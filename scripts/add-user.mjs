#!/usr/bin/env node
// Cadastra, atualiza, remove ou lista usuários do IPTUS.
//
//   node scripts/add-user.mjs <usuario>            (pede a senha sem mostrar na tela)
//   node scripts/add-user.mjs <usuario> --remove
//   node scripts/add-user.mjs --list
//
// O arquivo fica em private/users.json (ou no caminho de USERS_FILE).
// Ele guarda apenas hashes. NUNCA envie esse arquivo para o GitHub.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { Writable } from "node:stream";

const KEY_LEN = 64;
const file = process.env.USERS_FILE || path.join(process.cwd(), "private", "users.json");

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const [username] = args.filter((a) => !a.startsWith("--"));

function load() {
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  return Array.isArray(data) ? data : data.users ?? [];
}

function save(users) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ users }, null, 2) + "\n", { mode: 0o600 });
}

// Leitura de senha sem mostrar o que é digitado (uma única interface para as duas perguntas).
let muted = false;
let lines = null;
let rl = null;

async function askHidden(question) {
  if (!rl) {
    const out = new Writable({
      write(chunk, enc, cb) {
        if (!muted) process.stdout.write(chunk, enc);
        cb();
      },
    });
    rl = readline.createInterface({
      input: process.stdin,
      output: out,
      terminal: Boolean(process.stdin.isTTY),
    });
    lines = rl[Symbol.asyncIterator]();
  }
  process.stdout.write(question);
  muted = true;
  const { value } = await lines.next();
  muted = false;
  process.stdout.write("\n");
  return value ?? "";
}

function show(users) {
  console.log(`\nArquivo: ${file}`);
  console.log("\nPara o Render (variável USERS_JSON ou Secret File users.json), use este conteúdo:\n");
  console.log(JSON.stringify({ users }));
}

if (flags.has("--list")) {
  const users = load();
  console.log(users.length ? users.map((u) => `- ${u.username}`).join("\n") : "Nenhum usuário cadastrado.");
  process.exit(0);
}

if (!username) {
  console.error("Uso: node scripts/add-user.mjs <usuario> [--remove]  |  --list");
  process.exit(1);
}

let users = load();
const same = (u) => u.username.toLowerCase() === username.toLowerCase();

if (flags.has("--remove")) {
  if (!users.some(same)) {
    console.error(`Usuário "${username}" não existe.`);
    process.exit(1);
  }
  users = users.filter((u) => !same(u));
  save(users);
  console.log(`Usuário "${username}" removido.`);
  show(users);
  process.exit(0);
}

const password = await askHidden("Senha (mín. 8 caracteres): ");
if (password.length < 8) {
  rl?.close();
  console.error("Senha muito curta.");
  process.exit(1);
}
const again = await askHidden("Repita a senha: ");
rl?.close();
if (password !== again) {
  console.error("As senhas não conferem.");
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, KEY_LEN);
const record = { username, salt: salt.toString("hex"), hash: hash.toString("hex") };

const existed = users.some(same);
users = existed ? users.map((u) => (same(u) ? record : u)) : [...users, record];
save(users);

console.log(existed ? `Senha de "${username}" atualizada.` : `Usuário "${username}" criado.`);
show(users);
