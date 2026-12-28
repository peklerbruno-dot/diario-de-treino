import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * O que precisa ficar no banco sem que quem olha o banco leia: AES-GCM sobre o
 * `AUTH_SECRET`. Cada `uso` tem a sua chave.
 */
function chave(uso: string): Buffer {
  const segredo = process.env.AUTH_SECRET || "segredo-de-desenvolvimento-nao-use-em-producao";
  return createHash("sha256").update(`${uso}:${segredo}`).digest();
}

export function cifrar(uso: string, texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(uso), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), dados].map((b) => b.toString("base64url")).join(".");
}

export function decifrar(uso: string, guardado: string): string | null {
  try {
    const [iv, tag, dados] = guardado.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", chave(uso), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(dados), d.final()]).toString("utf8");
  } catch {
    return null; // AUTH_SECRET trocado: o que estava guardado deixa de valer.
  }
}
