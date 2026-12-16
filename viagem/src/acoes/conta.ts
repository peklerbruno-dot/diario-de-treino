"use server";

import { revalidatePath } from "next/cache";
import { bd } from "@/lib/bd";
import { ehDonoDoApp, exigirPessoa } from "@/lib/auth";
import { guardarSenha, senhaConfere, senhaFraca } from "@/lib/senha";
import type { ComValores } from "@/lib/formulario";
import { normalizarChave } from "@/lib/pix";
import { chaveDoGeminiFunciona, guardarChaveDoGemini, guardarClienteDoGoogle } from "@/lib/configuracao";

const texto = (d: FormData, campo: string) => String(d.get(campo) ?? "").trim();

export async function salvarPerfil(_: ComValores, dados: FormData): Promise<ComValores> {
  const pessoa = await exigirPessoa();
  const nome = texto(dados, "nome").replace(/\s+/g, " ").slice(0, 80);
  if (nome.length < 2) return { erro: "Escreva o seu nome.", valores: { nome } };
  await bd.pessoa.update({ where: { id: pessoa.id }, data: { nome } });
  // O nome que aparece nos grupos acompanha o da conta.
  await bd.membro.updateMany({ where: { pessoaId: pessoa.id }, data: { nome } });
  revalidatePath("/", "layout");
  return { valores: { ok: "perfil", nome } };
}

/** A chave Pix vale para todos os grupos da pessoa. */
export async function salvarPix(_: ComValores, dados: FormData): Promise<ComValores> {
  const pessoa = await exigirPessoa();
  const bruta = texto(dados, "pix");
  const n = bruta ? normalizarChave(bruta) : null;
  if (bruta && !n) {
    return { erro: "Não reconheci essa chave. Use CPF, celular com DDD, e-mail ou a chave aleatória.", valores: { pix: bruta } };
  }
  await bd.pessoa.update({ where: { id: pessoa.id }, data: { pix: n?.chave ?? "" } });
  revalidatePath("/", "layout");
  return { valores: { ok: "pix", pix: n?.chave ?? "" } };
}

export async function definirSenha(_: ComValores, dados: FormData): Promise<ComValores> {
  const pessoa = await exigirPessoa();
  const conta = await bd.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } });
  if (conta.senha && !(await senhaConfere(texto(dados, "atual"), conta.senha))) return { erro: "A senha atual não confere." };
  const nova = texto(dados, "nova");
  const fraca = senhaFraca(nova);
  if (fraca) return { erro: fraca };
  await bd.pessoa.update({ where: { id: pessoa.id }, data: { senha: await guardarSenha(nova) } });
  return { valores: { ok: "senha" } };
}

/** Zera o contador da aba Atividade. */
export async function marcarAtividadeVista(): Promise<void> {
  const pessoa = await exigirPessoa();
  await bd.pessoa.update({ where: { id: pessoa.id }, data: { atividadeVistaEm: new Date() } });
}

// --- Ajustes do app (só o dono) --------------------------------------------

export async function salvarChaveDoGemini(_: ComValores, dados: FormData): Promise<ComValores> {
  const pessoa = await exigirPessoa();
  if (!(await ehDonoDoApp(pessoa))) return { erro: "Só o dono do app mexe nisso." };
  if (texto(dados, "desligar") === "1") {
    await guardarChaveDoGemini(null);
    revalidatePath("/", "layout");
    return { valores: { ok: "gemini-desligado" } };
  }
  const chave = texto(dados, "chave").replace(/\s+/g, "");
  if (!/^AIza[\w-]{30,}$/.test(chave)) return { erro: "Isso não parece uma chave do Gemini — ela começa com “AIza”." };
  if (!(await chaveDoGeminiFunciona(chave))) return { erro: "O Google recusou essa chave. Confira se copiou inteira." };
  await guardarChaveDoGemini(chave);
  revalidatePath("/", "layout");
  return { valores: { ok: "gemini" } };
}

export async function salvarClienteDoGoogle(_: ComValores, dados: FormData): Promise<ComValores> {
  const pessoa = await exigirPessoa();
  if (!(await ehDonoDoApp(pessoa))) return { erro: "Só o dono do app mexe nisso." };
  if (texto(dados, "desligar") === "1") {
    await guardarClienteDoGoogle(null);
    revalidatePath("/", "layout");
    return { valores: { ok: "google-desligado" } };
  }
  const id = texto(dados, "clienteId");
  const segredo = texto(dados, "segredo");
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) {
    return { erro: "O ID do cliente termina em “.apps.googleusercontent.com”.", valores: { clienteId: id } };
  }
  if (segredo.length < 10) return { erro: "Cole a chave secreta do cliente (começa com “GOCSPX-”).", valores: { clienteId: id } };
  await guardarClienteDoGoogle({ id, segredo });
  revalidatePath("/", "layout");
  return { valores: { ok: "google" } };
}
