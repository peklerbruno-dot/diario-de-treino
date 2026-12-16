import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { clienteDoGoogle } from "./configuracao";

/**
 * Entrar com o Google, pelo fluxo OAuth 2.0 com código e PKCE — sem biblioteca:
 * são duas idas ao Google (trocar o código pelo token e pedir o perfil).
 *
 * O endereço de retorno é `<origem>/api/auth/google/retorno`, e precisa estar
 * cadastrado do mesmo jeito no cliente OAuth do Google Cloud.
 */

export const ESCOPOS = "openid email profile";

export const caminhoDeRetorno = "/api/auth/google/retorno";

export function novoPkce() {
  const verificador = randomBytes(32).toString("base64url");
  const desafio = createHash("sha256").update(verificador).digest("base64url");
  return { verificador, desafio, estado: randomBytes(16).toString("base64url") };
}

export async function urlDeEntrada(origem: string, desafio: string, estado: string): Promise<string | null> {
  const cliente = await clienteDoGoogle();
  if (!cliente) return null;
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", cliente.id);
  u.searchParams.set("redirect_uri", origem + caminhoDeRetorno);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", ESCOPOS);
  u.searchParams.set("state", estado);
  u.searchParams.set("code_challenge", desafio);
  u.searchParams.set("code_challenge_method", "S256");
  u.searchParams.set("prompt", "select_account");
  return u.toString();
}

export type PerfilGoogle = { sub: string; email: string; emailVerificado: boolean; nome: string; foto: string };

export async function trocarCodigo(origem: string, codigo: string, verificador: string): Promise<PerfilGoogle> {
  const cliente = await clienteDoGoogle();
  if (!cliente) throw new Error("O login com o Google não está configurado.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: codigo,
      client_id: cliente.id,
      client_secret: cliente.segredo,
      redirect_uri: origem + caminhoDeRetorno,
      grant_type: "authorization_code",
      code_verifier: verificador,
    }),
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`O Google recusou o código (${r.status}).`);
  const token = (await r.json()) as { access_token?: string };
  if (!token.access_token) throw new Error("O Google não devolveu o acesso.");
  const p = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!p.ok) throw new Error("Não consegui ler o perfil do Google.");
  const j = (await p.json()) as { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };
  if (!j.sub || !j.email) throw new Error("O Google não informou o e-mail.");
  return {
    sub: j.sub,
    email: j.email.toLowerCase(),
    emailVerificado: j.email_verified === true,
    nome: (j.name ?? j.email.split("@")[0]).slice(0, 80),
    foto: j.picture ?? "",
  };
}

/** A origem pública do pedido (atrás do proxy da Vercel). */
export function origemDe(h: Headers): string {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
