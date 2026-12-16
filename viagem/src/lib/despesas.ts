import "server-only";
import type { Prisma } from "@prisma/client";
import { bd } from "./bd";
import { novoId } from "./ids";
import { ehData, hoje, curta } from "./datas";
import { ehMoeda, formatar, lerValor } from "./dinheiro";
import {
  conferirPagadores,
  dividir,
  efeitos,
  ErroDeDivisao,
  infoCategoriaDeDespesa,
  type Entrada,
  type Modo,
} from "./contas";
import { registrar } from "./atividade";
import { ehFrequencia, ocorrencia } from "./recorrencia";
import { primeiroNome } from "./cores";

const MODOS_VALIDOS: Modo[] = ["igual", "exato", "porcentagem", "cotas"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RECIBO = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
/** O recibo chega reduzido pelo celular; acima disto é engano. */
const RECIBO_MAXIMO = 1_500_000;

export type Contexto = {
  grupoId: string;
  grupoNome: string;
  /** Quem lança. Nulo quando é o próprio app (despesa recorrente). */
  euId: string | null;
  moedaBase: string;
  cambios: unknown;
};

/**
 * Salvar uma despesa. Os campos são os do formulário:
 *   - valor, moeda, cambio, descricao, data, categoria, modo, notas;
 *   - pagador=<id>, ou pagador=varios e pago_<id> para cada um que pagou;
 *   - por pessoa, conforme o modo: inc_<id> (igual), val_<id> (exato),
 *     pct_<id> (porcentagem) ou cota_<id> (cotas);
 *   - recibo: a foto, como data URL; removerRecibo=sim para tirar;
 *   - repetir: semanal, mensal ou anual (só na despesa nova);
 *   - idCliente: o id que o celular sorteou para uma despesa lançada sem
 *     internet. Reenviar a mesma não duplica.
 * A conta é refeita aqui, com a mesma função que a tela usou para mostrar a
 * prévia — a tela só sugere, quem decide é `dividir`.
 *
 * Serve ao formulário, à fila do modo sem internet e ao cron das recorrências.
 */
export async function gravarDespesa(
  ctx: Contexto,
  campo: (nome: string) => string,
  extra: { recorrenciaId?: string } = {},
): Promise<{ erro: string } | { id: string; novo: boolean }> {
  const { grupoId, euId } = ctx;
  const texto = (n: string) => (campo(n) ?? "").trim();

  const descricao = texto("descricao").slice(0, 140);
  if (!descricao) return { erro: "Escreva o que foi (jantar, mercado, Uber…)." };
  const valor = lerValor(texto("valor"));
  if (valor == null || valor <= 0) return { erro: "Escreva o valor." };
  if (valor > 100_000_000_00) return { erro: "Valor alto demais — confira os zeros." };

  const moeda = texto("moeda") || ctx.moedaBase;
  if (!ehMoeda(moeda)) return { erro: "Moeda desconhecida." };
  const cambio = moeda === ctx.moedaBase ? 1 : Number(texto("cambio").replace(",", "."));
  if (!(cambio > 0)) return { erro: `Diga quanto vale 1 ${moeda} em ${ctx.moedaBase}.` };

  const data = texto("data") || hoje();
  if (!ehData(data)) return { erro: "Data inválida." };
  const modo = (texto("modo") || "igual") as Modo;
  if (!MODOS_VALIDOS.includes(modo)) return { erro: "Escolha como dividir." };

  const membros = await bd.membro.findMany({ where: { grupoId }, select: { id: true, nome: true, saiuEm: true } });
  const ids = new Set(membros.map((m) => m.id));

  let pagadores: Entrada[];
  const pagador = texto("pagador");
  if (pagador === "varios") {
    pagadores = membros
      .map((m) => ({ membroId: m.id, valor: lerValor(texto(`pago_${m.id}`)) ?? 0 }))
      .filter((p) => p.valor > 0);
  } else {
    if (!ids.has(pagador)) return { erro: "Diga quem pagou." };
    pagadores = [{ membroId: pagador, valor }];
  }

  const entradas: Entrada[] = [];
  for (const m of membros) {
    if (modo === "igual") {
      if (texto(`inc_${m.id}`) === "sim") entradas.push({ membroId: m.id, valor: 1 });
    } else if (modo === "exato") {
      const v = lerValor(texto(`val_${m.id}`));
      if (v) entradas.push({ membroId: m.id, valor: v });
    } else {
      const bruto = texto(`${modo === "porcentagem" ? "pct" : "cota"}_${m.id}`).replace(",", ".");
      const n = bruto ? Number(bruto) : 0;
      if (!Number.isFinite(n) || n < 0) return { erro: "Há um número inválido na divisão." };
      if (n > 0) entradas.push({ membroId: m.id, valor: n });
    }
  }

  let partes;
  try {
    pagadores = conferirPagadores(valor, pagadores);
    partes = dividir(modo, valor, entradas);
  } catch (e) {
    if (e instanceof ErroDeDivisao) return { erro: e.message };
    throw e;
  }

  let recibo: { mime: string; dados: Uint8Array<ArrayBuffer> } | null = null;
  const reciboBruto = texto("recibo");
  if (reciboBruto) {
    const m = reciboBruto.match(RECIBO);
    if (!m) return { erro: "A foto do recibo veio num formato estranho. Tente de novo." };
    const dados = new Uint8Array(Buffer.from(m[2], "base64"));
    if (dados.length > RECIBO_MAXIMO) return { erro: "A foto do recibo ficou grande demais. Tente de novo." };
    recibo = { mime: m[1], dados };
  }

  const categoria = infoCategoriaDeDespesa(texto("categoria") || "outro").valor;
  const campos = { descricao, categoria, data, valor, moeda, cambio, modo, notas: texto("notas").slice(0, 1000) };
  const linhas = {
    pagadores: { create: pagadores.map((p) => ({ membroId: p.membroId, valor: p.valor })) },
    partes: { create: partes.map((p) => ({ membroId: p.membroId, valor: p.valor, peso: p.peso })) },
  };
  const efeito = efeitos({ valor, cambio, pagadores, partes });
  const envolvidos = Object.keys(efeito);
  const nomeDe = (id: string | null) => primeiroNome(membros.find((m) => m.id === id)?.nome ?? "Alguém");
  const autor = euId ? nomeDe(euId) : "Repetição automática";

  // ----- edição --------------------------------------------------------------
  const despesaId = texto("despesaId");
  if (despesaId) {
    const antes = await bd.despesa.findFirst({
      where: { id: despesaId, grupoId, apagadoEm: null },
      include: { pagadores: true, partes: true },
    });
    if (!antes) return { erro: "Essa despesa não existe mais." };
    const operacoes: Prisma.PrismaPromise<unknown>[] = [
      bd.pagadorDespesa.deleteMany({ where: { despesaId } }),
      bd.parteDespesa.deleteMany({ where: { despesaId } }),
      bd.despesa.update({ where: { id: despesaId }, data: { ...campos, ...linhas, atualizadoEm: new Date() } }),
    ];
    if (recibo) operacoes.push(bd.recibo.upsert({ where: { despesaId }, create: { despesaId, ...recibo }, update: { ...recibo, criadoEm: new Date() } }));
    else if (texto("removerRecibo") === "sim") operacoes.push(bd.recibo.deleteMany({ where: { despesaId } }));
    await bd.$transaction(operacoes);

    const mudou = descreverMudancas(antes, { ...campos, pagadores, partes }, nomeDe);
    const efeitoAntes = efeitos({ valor: antes.valor, cambio: antes.cambio, pagadores: antes.pagadores, partes: antes.partes });
    await registrar({
      grupoId,
      autorId: euId,
      tipo: "despesa_editada",
      texto: `${autor} editou “${descricao}”${mudou ? `: ${mudou}` : ""}`,
      envolvidos: [...new Set([...envolvidos, ...Object.keys(efeitoAntes)])],
      efeitos: efeito,
      despesaId,
      moeda: ctx.moedaBase,
      aviso: mudou ? { titulo: `✏️ ${descricao}`, url: `/g/${grupoId}/d/${despesaId}`, corpo: `${autor} mudou ${mudou}.` } : undefined,
    });
    await lembrarCambio(ctx, moeda, cambio);
    return { id: despesaId, novo: false };
  }

  // ----- nova ----------------------------------------------------------------
  const idCliente = texto("idCliente");
  const id = UUID.test(idCliente) ? idCliente : novoId();
  // Já chegou antes (a fila reenviou depois de uma queda): não duplica.
  if (await bd.despesa.findUnique({ where: { id }, select: { id: true } })) return { id, novo: false };

  let recorrenciaId = extra.recorrenciaId ?? null;
  const repetir = texto("repetir");
  if (!recorrenciaId && ehFrequencia(repetir)) {
    recorrenciaId = novoId();
    const guardar: Record<string, string> = {};
    for (const n of CAMPOS_REPETIVEIS(membros.map((m) => m.id))) {
      const v = texto(n);
      if (v) guardar[n] = v;
    }
    await bd.recorrencia.create({
      data: {
        id: recorrenciaId,
        grupoId,
        descricao,
        valor,
        moeda,
        frequencia: repetir,
        proxima: ocorrencia(data, repetir, 1),
        campos: { ...guardar, ancora: data, n: "1" },
        criadoPorId: euId,
      },
    });
  }

  await bd.despesa.create({
    data: {
      id,
      grupoId,
      ...campos,
      criadoPorId: euId,
      recorrenciaId,
      ...linhas,
      ...(recibo ? { recibo: { create: recibo } } : {}),
    },
  });

  await registrar({
    grupoId,
    autorId: euId,
    tipo: "despesa_nova",
    texto: `${autor} lançou “${descricao}” · ${formatar(valor, moeda)}`,
    envolvidos,
    efeitos: efeito,
    despesaId: id,
    moeda: ctx.moedaBase,
    aviso: {
      titulo: `${infoCategoriaDeDespesa(categoria).emoji} ${descricao}`,
      url: `/g/${grupoId}/d/${id}`,
      corpo: `${autor} lançou ${formatar(valor, moeda)} em ${ctx.grupoNome}.`,
    },
  });
  await lembrarCambio(ctx, moeda, cambio);
  return { id, novo: true };
}

/** O que uma recorrência guarda para refazer a despesa: o formulário, menos o que é de cada vez. */
const CAMPOS_REPETIVEIS = (membroIds: string[]) => [
  "descricao",
  "valor",
  "moeda",
  "cambio",
  "categoria",
  "modo",
  "notas",
  "pagador",
  ...membroIds.flatMap((m) => [`pago_${m}`, `inc_${m}`, `val_${m}`, `pct_${m}`, `cota_${m}`]),
];

/** O câmbio usado vira a sugestão da próxima despesa nessa moeda. */
async function lembrarCambio(ctx: Contexto, moeda: string, cambio: number) {
  if (moeda === ctx.moedaBase) return;
  const cambios = { ...((ctx.cambios as Record<string, number>) ?? {}), [moeda]: cambio };
  await bd.grupo.update({ where: { id: ctx.grupoId }, data: { cambios } });
}

/** "valor R$ 100,00 → R$ 120,00; data 5 dez → 6 dez" — a frase do histórico da edição. */
function descreverMudancas(
  antes: {
    descricao: string;
    valor: number;
    moeda: string;
    data: string;
    categoria: string;
    pagadores: Entrada[];
    partes: Entrada[];
  },
  depois: { descricao: string; valor: number; moeda: string; data: string; categoria: string; pagadores: Entrada[]; partes: { membroId: string; valor: number }[] },
  nomeDe: (id: string) => string,
): string {
  const m: string[] = [];
  if (antes.descricao !== depois.descricao) m.push(`nome “${antes.descricao}” → “${depois.descricao}”`);
  if (antes.valor !== depois.valor || antes.moeda !== depois.moeda) {
    m.push(`valor ${formatar(antes.valor, antes.moeda)} → ${formatar(depois.valor, depois.moeda)}`);
  }
  if (antes.data !== depois.data) m.push(`data ${curta(antes.data)} → ${curta(depois.data)}`);
  if (antes.categoria !== depois.categoria) m.push(`categoria ${infoCategoriaDeDespesa(depois.categoria).nome.toLowerCase()}`);
  const chave = (xs: Entrada[]) => xs.map((x) => `${x.membroId}:${x.valor}`).sort().join("|");
  // Quem pagou mudou só se mudaram as pessoas — o valor de cada um acompanha o total.
  const quem = (xs: Entrada[]) => xs.map((x) => x.membroId).sort().join("|");
  if (quem(antes.pagadores) !== quem(depois.pagadores)) {
    m.push(`quem pagou: ${depois.pagadores.map((p) => nomeDe(p.membroId)).join(" e ")}`);
  }
  if (chave(antes.partes) !== chave(depois.partes) && antes.valor === depois.valor) m.push("a divisão");
  return m.join("; ");
}
