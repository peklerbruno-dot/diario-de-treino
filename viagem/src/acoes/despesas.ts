"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bd } from "@/lib/bd";
import { novoId } from "@/lib/ids";
import { exigirMembro } from "@/lib/auth";
import { valoresDigitados, type ComValores } from "@/lib/formulario";
import { hoje } from "@/lib/datas";
import { formatar } from "@/lib/dinheiro";
import { gravarDespesa } from "@/lib/despesas";
import { registrar } from "@/lib/atividade";
import { efeitos } from "@/lib/contas";
import { primeiroNome } from "@/lib/cores";
import { ErroDeLeitura, lerRecibo, type Recibo } from "@/lib/leitor";

const texto = (d: FormData, campo: string) => String(d.get(campo) ?? "").trim();

/** Salvar uma despesa pelo formulário. A regra mora em `src/lib/despesas.ts`. */
export async function salvarDespesa(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirMembro(grupoId);
  const r = await gravarDespesa(
    { grupoId, grupoNome: grupo.nome, euId: eu.id, moedaBase: grupo.moedaBase, cambios: grupo.cambios },
    (campo) => texto(dados, campo),
  );
  if ("erro" in r) {
    const valores = valoresDigitados(dados);
    delete valores.recibo; // a foto não volta no HTML: pesaria à toa
    return { erro: r.erro, valores };
  }
  revalidatePath(`/g/${grupoId}`, "layout");
  revalidatePath("/", "layout");
  redirect(texto(dados, "despesaId") ? `/g/${grupoId}/d/${r.id}` : `/g/${grupoId}?nova=${r.id}`);
}

async function mudarApagada(dados: FormData, apagar: boolean) {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirMembro(grupoId);
  const d = await bd.despesa.findFirst({
    where: { id: texto(dados, "despesaId"), grupoId, apagadoEm: apagar ? null : { not: null } },
    include: { pagadores: true, partes: true },
  });
  if (!d) return { grupoId, id: null };
  await bd.despesa.update({ where: { id: d.id }, data: { apagadoEm: apagar ? new Date() : null } });
  const ef = efeitos(d);
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: apagar ? "despesa_apagada" : "despesa_restaurada",
    texto: `${primeiroNome(eu.nome)} ${apagar ? "apagou" : "devolveu"} “${d.descricao}” · ${formatar(d.valor, d.moeda)}`,
    envolvidos: Object.keys(ef),
    efeitos: apagar ? Object.fromEntries(Object.entries(ef).map(([k, v]) => [k, -v])) : ef,
    despesaId: d.id,
    aviso: {
      titulo: apagar ? `🗑️ ${d.descricao}` : `↩️ ${d.descricao}`,
      url: `/g/${grupoId}/d/${d.id}`,
      corpo: `${primeiroNome(eu.nome)} ${apagar ? "apagou" : "devolveu"} essa despesa em ${grupo.nome}.`,
    },
  });
  revalidatePath(`/g/${grupoId}`, "layout");
  revalidatePath("/", "layout");
  return { grupoId, id: d.id };
}

export async function apagarDespesa(dados: FormData): Promise<void> {
  const { grupoId, id } = await mudarApagada(dados, true);
  redirect(id ? `/g/${grupoId}?apagada=${id}` : `/g/${grupoId}`);
}

export async function restaurarDespesa(dados: FormData): Promise<void> {
  const { grupoId, id } = await mudarApagada(dados, false);
  redirect(id ? `/g/${grupoId}/d/${id}` : `/g/${grupoId}`);
}

export async function comentar(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirMembro(grupoId);
  const t = texto(dados, "texto").slice(0, 1000);
  if (!t) return { erro: "Escreva o comentário." };
  const d = await bd.despesa.findFirst({
    where: { id: texto(dados, "despesaId"), grupoId },
    include: { pagadores: true, partes: true, comentarios: { select: { membroId: true } } },
  });
  if (!d) return { erro: "Essa despesa não existe mais." };
  await bd.comentario.create({ data: { id: novoId(), despesaId: d.id, membroId: eu.id, texto: t } });
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: "comentario",
    texto: `${primeiroNome(eu.nome)} comentou em “${d.descricao}”: ${t}`,
    // Avisa quem está na despesa e quem já comentou nela.
    envolvidos: [...d.pagadores.map((p) => p.membroId), ...d.partes.map((p) => p.membroId), ...d.comentarios.map((c) => c.membroId)],
    despesaId: d.id,
    aviso: { titulo: `💬 ${d.descricao}`, url: `/g/${grupoId}/d/${d.id}`, corpo: `${primeiroNome(eu.nome)} em ${grupo.nome}: ${t}` },
  });
  revalidatePath(`/g/${grupoId}/d/${d.id}`);
  return { valores: { ok: novoId() } };
}

export async function apagarComentario(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu } = await exigirMembro(grupoId);
  await bd.comentario.updateMany({
    where: { id: texto(dados, "comentarioId"), membroId: eu.id, despesa: { grupoId } },
    data: { apagadoEm: new Date() },
  });
  revalidatePath(`/g/${grupoId}/d/${texto(dados, "despesaId")}`);
}

export async function pararRecorrencia(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  await exigirMembro(grupoId);
  const r = await bd.recorrencia.findFirst({ where: { id: texto(dados, "recorrenciaId"), grupoId } });
  if (!r) return;
  await bd.recorrencia.update({ where: { id: r.id }, data: { ativa: !r.ativa } });
  revalidatePath(`/g/${grupoId}`, "layout");
}

export type RespostaDoRecibo = { erro?: string; recibo?: Recibo & { cambio?: number } };

/** A foto do recibo, lida pelo Gemini, para preencher a despesa nova. */
export async function lerFotoDoRecibo(grupoId: string, imagem: { tipo: string; base64: string }): Promise<RespostaDoRecibo> {
  const { grupo } = await exigirMembro(grupoId);
  if (!imagem?.base64 || !String(imagem.tipo).startsWith("image/")) return { erro: "Escolha uma foto." };
  try {
    const recibo = await lerRecibo({ inlineData: { mimeType: imagem.tipo, data: imagem.base64 } }, hoje());
    const cambios = (grupo.cambios as Record<string, number>) ?? {};
    return { recibo: { ...recibo, cambio: recibo.moeda === grupo.moedaBase ? 1 : cambios[recibo.moeda] } };
  } catch (e) {
    return { erro: e instanceof ErroDeLeitura ? e.message : "Não consegui ler a foto." };
  }
}
