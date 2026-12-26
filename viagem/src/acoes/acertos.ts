"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bd } from "@/lib/bd";
import { novoId } from "@/lib/ids";
import { exigirMembro } from "@/lib/auth";
import { valoresDigitados, type ComValores } from "@/lib/formulario";
import { ehData, hoje } from "@/lib/datas";
import { ehMoeda, formatar, formatarCambio, lerValor } from "@/lib/dinheiro";
import { registrar } from "@/lib/atividade";
import { primeiroNome } from "@/lib/cores";
import { naBase, pagamentoDisfarcado } from "@/lib/contas";

const texto = (d: FormData, campo: string) => String(d.get(campo) ?? "").trim();
const METODOS = ["pix", "dinheiro", "cartao", "outro"];

export async function registrarAcerto(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirMembro(grupoId);
  const recusar = (erro: string) => ({ erro, valores: valoresDigitados(dados) });

  const deId = texto(dados, "deId");
  const paraId = texto(dados, "paraId");
  const pago = lerValor(texto(dados, "valor"));
  const moeda = texto(dados, "moeda") || grupo.moedaBase;
  if (!ehMoeda(moeda)) return recusar("Moeda desconhecida.");
  const cambio = moeda === grupo.moedaBase ? 1 : Number(texto(dados, "cambio"));
  if (deId === paraId) return recusar("Quem paga e quem recebe precisam ser pessoas diferentes.");
  const pessoas = await bd.membro.findMany({ where: { grupoId, id: { in: [deId, paraId] } }, select: { id: true, nome: true } });
  if (pessoas.length !== 2) return recusar("Escolha quem pagou e quem recebeu.");
  if (pago == null || pago <= 0) return recusar("Escreva o valor.");
  if (!(cambio > 0) || !Number.isFinite(cambio)) return recusar(`Diga quanto esse valor em ${moeda} vale em ${grupo.moedaBase}.`);
  // O saldo anda na moeda do grupo; o que trocou de mão fica escrito na nota.
  const valor = Math.round(pago * cambio);
  if (valor <= 0) return recusar("Esse valor é pequeno demais para converter.");
  const original = moeda === grupo.moedaBase ? "" : formatar(pago, moeda);
  const quanto = `${formatar(valor, grupo.moedaBase)}${original && ` (${original})`}`;
  const nome = (id: string) => primeiroNome(pessoas.find((p) => p.id === id)?.nome ?? "Alguém");

  const id = novoId();
  await bd.pagamento.create({
    data: {
      id,
      grupoId,
      deId,
      paraId,
      valor,
      data: ehData(texto(dados, "data")) ? texto(dados, "data") : hoje(),
      notas: [original && `${original}, 1 ${moeda} = ${formatarCambio(cambio)}`, texto(dados, "notas")].filter(Boolean).join(" · ").slice(0, 300),
      metodo: METODOS.includes(texto(dados, "metodo")) ? texto(dados, "metodo") : "",
      criadoPorId: eu.id,
    },
  });
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: "acerto",
    texto: `${nome(deId)} pagou ${quanto} para ${nome(paraId)}`,
    envolvidos: [deId, paraId],
    efeitos: { [deId]: valor, [paraId]: -valor },
    pagamentoId: id,
    aviso: { titulo: "🤝 Acerto registrado", url: `/g/${grupoId}`, corpo: `${nome(deId)} pagou ${quanto} para ${nome(paraId)} em ${grupo.nome}.` },
  });
  revalidatePath(`/g/${grupoId}`, "layout");
  revalidatePath("/", "layout");
  redirect(`/g/${grupoId}?acerto=1`);
}

/**
 * Uma despesa que na verdade era alguém pagando uma dívida vira um acerto. Os
 * saldos não mudam: só sai da lista de gastos e dos gráficos.
 */
export async function virarAcerto(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirMembro(grupoId);
  const d = await bd.despesa.findFirst({
    where: { id: texto(dados, "despesaId"), grupoId, apagadoEm: null, recorrenciaId: null },
    include: { pagadores: true, partes: true },
  });
  const par = d && pagamentoDisfarcado(d);
  if (!d || !par) redirect(`/g/${grupoId}`);
  const pessoas = await bd.membro.findMany({ where: { grupoId, id: { in: [par.deId, par.paraId] } }, select: { id: true, nome: true } });
  const nome = (id: string) => primeiroNome(pessoas.find((p) => p.id === id)?.nome ?? "Alguém");
  const valor = naBase(d).total;
  const id = novoId();
  const feito = await bd.$transaction(async (tx) => {
    // Só quem de fato tirou a despesa cria o acerto: dois toques não duplicam.
    const r = await tx.despesa.updateMany({ where: { id: d.id, apagadoEm: null }, data: { apagadoEm: new Date() } });
    if (r.count !== 1) return false;
    await tx.pagamento.create({
      data: { id, grupoId, ...par, valor, data: d.data, notas: [d.moeda !== grupo.moedaBase && formatar(d.valor, d.moeda), d.descricao, d.notas].filter(Boolean).join(" · ").slice(0, 300), metodo: "", criadoPorId: eu.id },
    });
    return true;
  });
  if (feito) {
    await registrar({
      grupoId,
      autorId: eu.id,
      tipo: "acerto",
      texto: `${primeiroNome(eu.nome)} marcou “${d.descricao}” como pagamento: ${nome(par.deId)} pagou ${formatar(valor, grupo.moedaBase)} para ${nome(par.paraId)}`,
      envolvidos: [par.deId, par.paraId],
      pagamentoId: id,
    });
  }
  revalidatePath(`/g/${grupoId}`, "layout");
  revalidatePath("/", "layout");
  redirect(`/g/${grupoId}/saldos#acerto-${id}`);
}

export async function apagarAcerto(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirMembro(grupoId);
  const p = await bd.pagamento.findFirst({ where: { id: texto(dados, "pagamentoId"), grupoId, apagadoEm: null }, include: { de: true, para: true } });
  if (!p) return;
  await bd.pagamento.update({ where: { id: p.id }, data: { apagadoEm: new Date() } });
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: "acerto_apagado",
    texto: `${primeiroNome(eu.nome)} desfez o acerto de ${formatar(p.valor, grupo.moedaBase)} de ${primeiroNome(p.de.nome)} para ${primeiroNome(p.para.nome)}`,
    envolvidos: [p.deId, p.paraId],
    efeitos: { [p.deId]: -p.valor, [p.paraId]: p.valor },
    pagamentoId: p.id,
  });
  revalidatePath(`/g/${grupoId}`, "layout");
  revalidatePath("/", "layout");
}

/**
 * "Lembrar": avisa no celular de quem deve, uma vez a cada 12 horas por
 * dupla — lembrete que vira insistência estraga amizade.
 */
export async function lembrar(grupoId: string, devedorId: string, valor: number): Promise<{ ok: boolean; erro?: string }> {
  const { eu, grupo } = await exigirMembro(grupoId);
  const devedor = await bd.membro.findFirst({ where: { id: devedorId, grupoId, saiuEm: null } });
  if (!devedor || devedor.id === eu.id) return { ok: false, erro: "Pessoa inválida." };
  const recente = await bd.atividade.findFirst({
    where: { grupoId, tipo: "lembrete", autorId: eu.id, envolvidos: { has: devedorId }, criadoEm: { gt: new Date(Date.now() - 12 * 3600_000) } },
  });
  if (recente) return { ok: false, erro: "Você já lembrou essa pessoa há pouco. Dá um tempo 🙂" };
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: "lembrete",
    texto: `${primeiroNome(eu.nome)} lembrou ${primeiroNome(devedor.nome)} de acertar ${formatar(valor, grupo.moedaBase)}`,
    envolvidos: [devedorId],
    aviso: {
      titulo: `🔔 ${grupo.nome}`,
      url: `/g/${grupoId}/acertar?de=${devedorId}&para=${eu.id}&valor=${valor}`,
      corpo: `${primeiroNome(eu.nome)} está lembrando: você deve ${formatar(valor, grupo.moedaBase)}. Toque para pagar por Pix.`,
    },
  });
  return { ok: true };
}
