import "server-only";
import { createHash } from "node:crypto";
import { bd } from "./bd";
import { novoId, novoSegredo } from "./ids";

/**
 * Links de nova senha. O app não manda e-mail, então o caminho é humano: a
 * pessoa pede em "Esqueci a senha", quem administra um grupo dela recebe um
 * aviso, gera o link aqui e manda pelo WhatsApp.
 *
 * Só o hash do link fica no banco (um link em aberto vale tanto quanto a
 * senha que cria). Vale 48 horas e uma vez só; gerar outro anula o anterior.
 */

const VALIDADE_MS = 48 * 3600_000;
const marcar = (token: string) => createHash("sha256").update(token).digest("hex");

export async function gerarTroca(pessoaId: string, criadoPorId: string | null): Promise<string> {
  const token = novoSegredo();
  await bd.$transaction([
    bd.trocaDeSenha.updateMany({ where: { pessoaId, usadoEm: null }, data: { usadoEm: new Date() } }),
    bd.trocaDeSenha.create({
      data: { id: novoId(), pessoaId, tokenHash: marcar(token), expiraEm: new Date(Date.now() + VALIDADE_MS), criadoPorId },
    }),
  ]);
  return token;
}

/** A troca que o link abre, se ainda vale. */
export async function trocaValida(token: string) {
  if (!token || token.length < 20) return null;
  const t = await bd.trocaDeSenha.findUnique({ where: { tokenHash: marcar(token) }, include: { pessoa: { select: { id: true, nome: true, email: true } } } });
  if (!t || t.usadoEm || t.expiraEm < new Date()) return null;
  return t;
}

export async function usarTroca(id: string): Promise<boolean> {
  const r = await bd.trocaDeSenha.updateMany({ where: { id, usadoEm: null, expiraEm: { gt: new Date() } }, data: { usadoEm: new Date() } });
  return r.count === 1;
}
