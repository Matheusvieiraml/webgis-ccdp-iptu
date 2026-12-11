import crypto from "crypto";
import fs from "fs";
import path from "path";
import express, { type Express, type Request, type Response, type NextFunction } from "express";

/**
 * Autenticação do IPTUS.
 *
 * - Os usuários ficam em um arquivo que só o SERVIDOR lê (nunca é enviado ao navegador).
 * - Só são guardados hashes (scrypt + salt), nunca senhas em texto.
 * - A sessão é um cookie HttpOnly assinado com HMAC (SESSION_SECRET).
 *
 * Onde o servidor procura os usuários, em ordem:
 *   1. variável de ambiente USERS_JSON (o conteúdo do arquivo)
 *   2. arquivo indicado em USERS_FILE
 *   3. ./private/users.json
 *   4. /etc/secrets/users.json (Secret Files do Render)
 *
 * Para cadastrar usuários: node scripts/add-user.mjs <usuario>
 */

interface UserRecord {
  username: string;
  salt: string; // hex
  hash: string; // hex, 64 bytes
}

const COOKIE_NAME = "iptus_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 horas
const MAX_ATTEMPTS = 8; // tentativas por IP...
const WINDOW_MS = 15 * 60 * 1000; // ...a cada 15 minutos
const KEY_LEN = 64;

const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
if (!process.env.SESSION_SECRET) {
  console.warn(
    "[auth] SESSION_SECRET não definido: usando um segredo aleatório. " +
      "Todos serão deslogados a cada reinício. Defina SESSION_SECRET em produção."
  );
}

/* ---------- usuários ---------- */

function parseUsers(raw: string): UserRecord[] {
  const data = JSON.parse(raw);
  const list = Array.isArray(data) ? data : data?.users;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (u: any) =>
      u && typeof u.username === "string" && typeof u.salt === "string" && typeof u.hash === "string"
  );
}

function loadUsers(): UserRecord[] {
  try {
    if (process.env.USERS_JSON) return parseUsers(process.env.USERS_JSON);
    const candidates = [
      process.env.USERS_FILE,
      path.join(process.cwd(), "private", "users.json"),
      "/etc/secrets/users.json",
    ].filter(Boolean) as string[];
    for (const file of candidates) {
      if (fs.existsSync(file)) return parseUsers(fs.readFileSync(file, "utf8"));
    }
  } catch (err) {
    console.error("[auth] Falha ao ler o arquivo de usuários:", (err as Error).message);
  }
  return [];
}

/** Devolve o nome do usuário se a senha conferir; senão null. */
function authenticate(username: string, password: string): string | null {
  const user = loadUsers().find((u) => u.username.toLowerCase() === username.toLowerCase());

  // Faz o cálculo mesmo se o usuário não existir, para não revelar pelo tempo de resposta.
  const salt = Buffer.from(user?.salt ?? "00".repeat(16), "hex");
  const expected = Buffer.from(user?.hash ?? "00".repeat(KEY_LEN), "hex");
  const actual = crypto.scryptSync(password, salt, KEY_LEN);

  const ok = expected.length === KEY_LEN && crypto.timingSafeEqual(actual, expected);
  return user && ok ? user.username : null;
}

/* ---------- sessão (cookie assinado) ---------- */

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

function createToken(username: string): string {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS })).toString(
    "base64url"
  );
  return `${payload}.${sign(payload)}`;
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function getSessionUser(req: Request): string | null {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data.u !== "string" || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data.u;
  } catch {
    return null;
  }
}

function setSessionCookie(req: Request, res: Response, value: string, maxAgeMs: number) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
  ];
  if (req.secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

/* ---------- limite de tentativas ---------- */

const attempts = new Map<string, { count: number; resetAt: number }>();

function tooManyAttempts(ip: string): boolean {
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < Date.now()) return false;
  return entry.count >= MAX_ATTEMPTS;
}

function registerFailure(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

/* ---------- middleware e rotas ---------- */

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = getSessionUser(req);
  if (!user) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(401).json({ error: "Não autenticado" });
  }
  res.locals.user = user;
  next();
}

export function registerAuth(app: Express) {
  app.post("/api/login", express.json({ limit: "2kb" }), async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const ip = req.ip || "desconhecido";

    if (tooManyAttempts(ip)) {
      return res.status(429).json({ error: "Muitas tentativas. Tente novamente em alguns minutos." });
    }

    const { username, password } = req.body ?? {};
    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username ||
      !password ||
      username.length > 100 ||
      password.length > 200
    ) {
      return res.status(400).json({ error: "Informe usuário e senha." });
    }

    const name = authenticate(username.trim(), password);
    if (!name) {
      registerFailure(ip);
      await new Promise((r) => setTimeout(r, 400));
      return res.status(401).json({ error: "Usuário ou senha inválidos." });
    }

    attempts.delete(ip);
    setSessionCookie(req, res, createToken(name), SESSION_TTL_MS);
    res.json({ username: name });
  });

  app.post("/api/logout", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    setSessionCookie(req, res, "", 0);
    res.json({ ok: true });
  });

  app.get("/api/me", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const user = getSessionUser(req);
    if (!user) return res.status(401).json({ error: "Não autenticado" });
    res.json({ username: user });
  });
}
