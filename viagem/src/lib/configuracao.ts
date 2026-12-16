import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { bd } from "./bd";

/**
 * Ajustes do app inteiro que o dono muda pela tela, sem mexer na Vercel: a
 * chave do Gemini (leitura de recibo) e o cliente OAuth do Google (entrar com o
 * Google). Ficam no banco cifrados com AES-GCM sobre o `AUTH_SECRET`, para que
 * um backup do banco sozinho não os entregue. Variável de ambiente, quando
 * existe, tem precedência.
 */

function cifra(): Buffer {
  const segredo = process.env.AUTH_SECRET || "segredo-de-desenvolvimento-nao-use-em-producao";
  return createHash("sha256").update(`configuracao:${segredo}`).digest();
}

function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cifra(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), dados].map((b) => b.toString("base64url")).join(".");
}

function decifrar(guardado: string): string | null {
  try {
    const [iv, tag, dados] = guardado.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", cifra(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(dados), d.final()]).toString("utf8");
  } catch {
    return null; // AUTH_SECRET trocado: o que estava guardado deixa de valer.
  }
}

const cache = new Map<string, { valor: string | null; ate: number }>();

async function ler(chave: string): Promise<string | null> {
  const c = cache.get(chave);
  if (c && c.ate > Date.now()) return c.valor;
  const linha = await bd.configuracao.findUnique({ where: { chave } });
  const valor = linha ? decifrar(linha.valor) : null;
  cache.set(chave, { valor, ate: Date.now() + 60_000 });
  return valor;
}

async function gravar(chave: string, valor: string | null): Promise<void> {
  if (valor) {
    const v = cifrar(valor);
    await bd.configuracao.upsert({ where: { chave }, create: { chave, valor: v }, update: { valor: v } });
  } else {
    await bd.configuracao.deleteMany({ where: { chave } });
  }
  cache.delete(chave);
}

// --- Gemini -----------------------------------------------------------------

export async function chaveDoGemini(): Promise<string | null> {
  return process.env.GEMINI_API_KEY || (await ler("gemini_api_key"));
}
export const guardarChaveDoGemini = (chave: string | null) => gravar("gemini_api_key", chave);
export const geminiVemDaVercel = () => Boolean(process.env.GEMINI_API_KEY);

/** Pergunta ao Google se a chave serve, sem gastar cota de geração. */
export async function chaveDoGeminiFunciona(chave: string): Promise<boolean> {
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(chave)}`, {
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    return r.ok;
  } catch {
    return false;
  }
}

// --- Google (entrar com o Google) -------------------------------------------

export type ClienteGoogle = { id: string; segredo: string };

export async function clienteDoGoogle(): Promise<ClienteGoogle | null> {
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    return { id: process.env.GOOGLE_CLIENT_ID, segredo: process.env.GOOGLE_CLIENT_SECRET };
  }
  const bruto = await ler("google_oauth");
  if (!bruto) return null;
  try {
    const j = JSON.parse(bruto) as ClienteGoogle;
    return j.id && j.segredo ? j : null;
  } catch {
    return null;
  }
}
export const guardarClienteDoGoogle = (c: ClienteGoogle | null) => gravar("google_oauth", c ? JSON.stringify(c) : null);
export const googleVemDaVercel = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
