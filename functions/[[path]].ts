import { onRequest } from '@cloudflare/pages-plugin-static-assets';

export interface Env {
  USERS_JSON?: string;
  SESSION_SECRET?: string;
  MAP_DATA_BUCKET?: R2Bucket;
}

// Configurações Globais de Autenticação
const COOKIE_NAME = "iptus_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 horas
const KEY_LEN = 64;

// Cache local das features (em memória do Worker)
let cachedGeoJson: any = null;

async function getSessionUser(request: Request, secret: string): Promise<string | null> {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) return null;

  const cookies = Object.fromEntries(
    cookieHeader.split(";").map(c => {
      const [k, ...v] = c.trim().split("=");
      return [k, decodeURIComponent(v.join("="))];
    })
  );

  const token = cookies[COOKIE_NAME];
  if (!token) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  // Validação da Assinatura HMAC SHA-256 via Web Crypto API (Nativa do Cloudflare Workers)
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  // Re-escrever verificação da assinatura
  const payloadUint8 = encoder.encode(payload);
  const signatureUint8 = Uint8Array.from(atob(signature.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  const isValid = await crypto.subtle.verify("HMAC", key, signatureUint8, payloadUint8);
  if (!isValid) return null;

  try {
    const data = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof data.u !== "string" || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data.u;
  } catch {
    return null;
  }
}

// Roteador de funções Serverless do Cloudflare Pages Functions
export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);

  const secret = env.SESSION_SECRET || "fallback-secret-key-change-me";

  // Rotas de Autenticação / API
  if (url.pathname === "/api/me") {
    const user = await getSessionUser(request, secret);
    if (!user) return new Response(JSON.stringify({ error: "Não autenticado" }), { status: 401 });
    return new Response(JSON.stringify({ username: user }), { headers: { "Content-Type": "application/json" } });
  }

  // Rota de Processamento de Mapa no Edge (Pre-processed Bounding Box Query)
  if (url.pathname === "/api/map-data") {
    const user = await getSessionUser(request, secret);
    if (!user) return new Response(JSON.stringify({ error: "Não autenticado" }), { status: 401 });

    const minLng = parseFloat(url.searchParams.get("minLng") || "");
    const minLat = parseFloat(url.searchParams.get("minLat") || "");
    const maxLng = parseFloat(url.searchParams.get("maxLng") || "");
    const maxLat = parseFloat(url.searchParams.get("maxLat") || "");

    if (isNaN(minLng) || isNaN(minLat) || isNaN(maxLng) || isNaN(maxLat)) {
      return new Response(JSON.stringify({ error: "Parâmetros de Bounding Box inválidos" }), { status: 400 });
    }

    // Se tivermos um Bucket R2 configurado para os dados pré-processados
    if (env.MAP_DATA_BUCKET) {
      const cachedData = await env.MAP_DATA_BUCKET.get("map-data.json");
      if (cachedData) {
        const fullGeoJson = await cachedData.json();
        // Filtragem direta usando Bounding Box nativo leve
        const filtered = (fullGeoJson as any).features.filter((f: any) => {
          const bbox = f.bbox || [];
          if (bbox.length === 4) {
            return !(bbox[0] > maxLng || bbox[2] < minLng || bbox[1] > maxLat || bbox[3] < minLat);
          }
          return true;
        });

        return new Response(JSON.stringify({ type: "FeatureCollection", features: filtered }), {
          headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" }
        });
      }
    }

    return new Response(JSON.stringify({ type: "FeatureCollection", features: [] }), {
      headers: { "Content-Type": "application/json" }
    });
  }

  // Pass-through para os arquivos estáticos compilados do Vite
  return context.env.ASSETS.fetch(request);
}
