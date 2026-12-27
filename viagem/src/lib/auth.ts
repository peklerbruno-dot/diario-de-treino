import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { bd } from "./bd";

/**
 * A porta. Uma conta por pessoa, com e-mail e senha ou pelo Google.
 *
 * A sessão é um cookie assinado com HMAC (`pessoaId.expira.assinatura`); o
 * servidor não guarda sessão nenhuma. Trocar `AUTH_SECRET` derruba todas as
 * sessões de uma vez. O nome do cookie é o da primeira versão do app, para
 * ninguém ser deslogado pela troca.
 *
 * Qualquer um cria conta — mas uma conta sozinha não vê nada: um grupo só
 * aparece para quem entrou pelo convite dele ou foi posto lá por alguém.
 */

const COOKIE = "viagem_sessao";
const DURACAO_MS = 1000 * 60 * 60 * 24 * 180; // 180 dias: conta de grupo não é banco

function segredo(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET ausente ou curto demais.");
    return "segredo-de-desenvolvimento-nao-use-em-producao";
  }
  return s;
}

export const assinar = (carga: string) => createHmac("sha256", segredo()).update(carga).digest("base64url");

export function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export type PessoaNaSessao = {
  id: string;
  nome: string;
  email: string;
  foto: string;
  pix: string;
  temSenha: boolean;
  temGoogle: boolean;
  atividadeVistaEm: Date | null;
};

export async function abrirSessao(pessoaId: string): Promise<void> {
  const expira = Date.now() + DURACAO_MS;
  const carga = `${pessoaId}.${expira}`;
  (await cookies()).set(COOKIE, `${carga}.${assinar(carga)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expira),
  });
  await bd.pessoa.update({ where: { id: pessoaId }, data: { ultimoAcesso: new Date() } }).catch(() => {});
}

export async function fecharSessao(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

async function idDaSessao(): Promise<string | null> {
  const bruto = (await cookies()).get(COOKIE)?.value;
  if (!bruto) return null;
  const pedacos = bruto.split(".");
  if (pedacos.length !== 3) return null;
  const [pessoaId, expira, assinatura] = pedacos;
  if (!iguais(assinar(`${pessoaId}.${expira}`), assinatura)) return null;
  if (!(Number(expira) > Date.now())) return null;
  return pessoaId;
}

export const pessoaAtual = cache(async (): Promise<PessoaNaSessao | null> => {
  const id = await idDaSessao();
  if (!id) return null;
  const p = await bd.pessoa.findUnique({ where: { id } });
  if (!p) return null;
  return {
    id: p.id,
    nome: p.nome,
    email: p.email,
    foto: p.foto,
    pix: p.pix,
    temSenha: Boolean(p.senha),
    temGoogle: Boolean(p.googleId),
    atividadeVistaEm: p.atividadeVistaEm,
  };
});

export async function exigirPessoa(): Promise<PessoaNaSessao> {
  const pessoa = await pessoaAtual();
  if (!pessoa) redirect("/entrar");
  return pessoa;
}

/**
 * A pessoa, o grupo e quem ela é no grupo. Quem não é do grupo recebe "não
 * encontrado" — nem fica sabendo que ele existe.
 */
export const exigirMembro = cache(async (grupoId: string) => {
  // As três perguntas saem juntas; as respostas são conferidas na ordem certa.
  const id = await idDaSessao();
  if (!id) redirect("/entrar");
  const [pessoa, eu, grupo] = await Promise.all([
    exigirPessoa(),
    bd.membro.findFirst({ where: { grupoId, pessoaId: id, saiuEm: null } }),
    bd.grupo.findUnique({ where: { id: grupoId } }),
  ]);
  if (!eu || !grupo) notFound();
  return { pessoa, eu, grupo };
});

export async function exigirAdmin(grupoId: string) {
  const r = await exigirMembro(grupoId);
  if (!r.eu.admin) redirect(`/g/${grupoId}/ajustes`);
  return r;
}

/**
 * O dono do app: quem mexe nos ajustes que valem para todo mundo (o login com
 * o Google, a chave do Gemini). É `DONO_EMAIL`, se existir; senão, a primeira
 * conta criada.
 */
export async function ehDonoDoApp(pessoa: { id: string; email: string }): Promise<boolean> {
  const dono = (process.env.DONO_EMAIL ?? "").trim().toLowerCase();
  if (dono) return pessoa.email.toLowerCase() === dono;
  const primeira = await bd.pessoa.findFirst({ orderBy: { criadoEm: "asc" }, select: { id: true } });
  return primeira?.id === pessoa.id;
}

/** Só aceita voltar para um endereço deste próprio app. */
export const destinoSeguro = (volta: string | null | undefined) =>
  volta && volta.startsWith("/") && !volta.startsWith("//") && !volta.startsWith("/\\") ? volta : "/";
