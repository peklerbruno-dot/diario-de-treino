import {
  diasNoMes,
  mesesDepois,
  montarData,
  nomeDoMes,
  partesDaData,
} from "./datas";
import { diaUtilAnterior, proximoDiaUtil } from "./dia-util";
import { aoReal } from "./dinheiro";
import type { Lancamento } from "./tipos";

/**
 * Os impostos da empresa, previstos.
 *
 * O que os boletos mostram:
 *  - o DAS é um **percentual do faturamento do mês anterior** (6% na primeira
 *    faixa do Simples);
 *  - o DARF Unificado é um valor fixo todo mês;
 *  - há uma taxa anual, uma vez por ano;
 *  - todos vencem "dia 20", e o dia 20 que cai em fim de semana ou feriado
 *    muda: o DAS vai para o próximo dia útil, o DARF para o anterior.
 *
 * O faturamento de um mês é a soma de notas fixas (sempre iguais) mais uma nota
 * que varia, e na data de emitir as notas (dia 20) a pessoa o confirma. Até lá
 * o app usa o previsto: as fixas mais a média da que varia. Confirmado o mês, o
 * DAS do mês seguinte deixa de ser estimativa e passa a ser a conta exata.
 *
 * Tudo isso é Débito/Pix, nunca crédito.
 */
export interface ConfigDosImpostos {
  /** As notas que são sempre do mesmo valor, em centavos. */
  notasFixasCents: number[];
  /** O valor médio da nota que varia, em centavos. */
  notaVariavelCents: number;
  /** A alíquota do DAS, em %. */
  aliquotaPercent: number;
  /** O DARF Unificado mensal; 0 desliga. */
  darfCents: number;
  /** A taxa anual (TFE): valor, mês (1–12) e dia; valor 0 desliga. */
  taxaAnual: { cents: number; mes: number; dia: number };
}

export const CHAVE_DOS_IMPOSTOS = "impostos";
/** O faturamento confirmado de cada mês fica em Ajustes, em `faturamento:AAAA-MM`. */
export const prefixoDoFaturamento = "faturamento:";
export const chaveDoFaturamento = (competencia: string) =>
  `${prefixoDoFaturamento}${competencia}`;

/** Marca (em `fixoId`) as guias que o app escreve sozinho. */
export const IMPOSTO_DO_APP = "imposto";
/** ...e as que a pessoa mexeu à mão: o app não as recalcula mais. */
export const IMPOSTO_AJUSTADO = "imposto-ajustado";

/** O ponto de partida: vazio. Os valores são da pessoa e ela os digita no app. */
export const CONFIG_INICIAL: ConfigDosImpostos = {
  notasFixasCents: [],
  notaVariavelCents: 0,
  aliquotaPercent: 6,
  darfCents: 0,
  taxaAnual: { cents: 0, mes: 6, dia: 10 },
};

export function lerConfigDosImpostos(
  bruto: string | undefined,
): ConfigDosImpostos | null {
  if (!bruto) return null;
  try {
    const l = JSON.parse(bruto) as Partial<ConfigDosImpostos>;
    const lista = Array.isArray(l.notasFixasCents)
      ? l.notasFixasCents.filter((n) => typeof n === "number" && n > 0)
      : [];
    if (
      typeof l.aliquotaPercent !== "number" ||
      l.aliquotaPercent <= 0 ||
      l.aliquotaPercent > 40
    ) {
      return null;
    }
    return {
      notasFixasCents: lista,
      notaVariavelCents:
        typeof l.notaVariavelCents === "number"
          ? Math.max(0, l.notaVariavelCents)
          : 0,
      aliquotaPercent: l.aliquotaPercent,
      darfCents: typeof l.darfCents === "number" ? Math.max(0, l.darfCents) : 0,
      taxaAnual: {
        cents:
          typeof l.taxaAnual?.cents === "number"
            ? Math.max(0, l.taxaAnual.cents)
            : 0,
        mes: Number.isInteger(l.taxaAnual?.mes)
          ? Math.min(12, Math.max(1, l.taxaAnual!.mes))
          : 6,
        dia: Number.isInteger(l.taxaAnual?.dia)
          ? Math.min(28, Math.max(1, l.taxaAnual!.dia))
          : 10,
      },
    };
  } catch {
    return null;
  }
}

export const escreverConfigDosImpostos = (c: ConfigDosImpostos): string =>
  JSON.stringify(c);

/** O faturamento que se espera num mês: as notas fixas mais a média da que varia. */
export function faturamentoPrevisto(c: ConfigDosImpostos): number {
  return c.notasFixasCents.reduce((t, n) => t + n, 0) + c.notaVariavelCents;
}

/** O DAS de uma base de faturamento: a alíquota sobre ela, em centavos inteiros. */
export function dasDe(baseCents: number, aliquotaPercent: number): number {
  return Math.round((baseCents * aliquotaPercent) / 100);
}

export interface Guia {
  /** O que identifica a guia e não muda: dá o id do lançamento. */
  chave: string;
  tipo: "DAS" | "DARF" | "TFE";
  /** O mês de que a guia trata, "AAAA-MM" (o mês anterior ao do vencimento). */
  competencia: string;
  vencimento: string;
  valorCents: number;
  /** `true` enquanto o faturamento do mês não foi confirmado. */
  estimada: boolean;
}

const mesAnterior = (ano: number, mes: number): string => {
  const total = ano * 12 + (mes - 1) - 1;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
};

/**
 * As guias com vencimento de `de` até `ate` (datas "AAAA-MM-DD").
 *
 * `confirmados` é o faturamento confirmado por mês ("AAAA-MM" → centavos).
 */
export function guiasDosImpostos(opcoes: {
  config: ConfigDosImpostos;
  confirmados: Record<string, number>;
  de: string;
  ate: string;
}): Guia[] {
  const { config, confirmados, de, ate } = opcoes;
  const guias: Guia[] = [];
  const inicio = partesDaData(de);
  const fim = partesDaData(ate);
  const meses = (fim.ano - inicio.ano) * 12 + (fim.mes - inicio.mes);

  for (let k = 0; k <= meses; k++) {
    const primeiro = mesesDepois(montarData(inicio.ano, inicio.mes, 1), k);
    const { ano, mes } = partesDaData(primeiro);
    const mm = String(mes).padStart(2, "0");
    const dia20 = montarData(ano, mes, Math.min(20, diasNoMes(ano, mes)));
    const competencia = mesAnterior(ano, mes);

    // O DAS: um dia 20 que não é útil anda para frente.
    const baseConfirmada = confirmados[competencia];
    const base = baseConfirmada ?? faturamentoPrevisto(config);
    if (base > 0) {
      guias.push({
        chave: `das-${ano}-${mm}`,
        tipo: "DAS",
        competencia,
        vencimento: proximoDiaUtil(dia20),
        valorCents: dasDe(base, config.aliquotaPercent),
        estimada: baseConfirmada === undefined,
      });
    }
    // O DARF: um dia 20 que não é útil volta.
    if (config.darfCents > 0) {
      guias.push({
        chave: `darf-${ano}-${mm}`,
        tipo: "DARF",
        competencia,
        vencimento: diaUtilAnterior(dia20),
        valorCents: config.darfCents,
        estimada: false,
      });
    }
    // A taxa anual, uma vez por ano, na data marcada.
    if (config.taxaAnual.cents > 0 && mes === config.taxaAnual.mes) {
      guias.push({
        chave: `tfe-${ano}`,
        tipo: "TFE",
        competencia,
        vencimento: montarData(ano, mes, config.taxaAnual.dia),
        valorCents: config.taxaAnual.cents,
        estimada: false,
      });
    }
  }
  return guias.filter((g) => g.vencimento >= de && g.vencimento <= ate);
}

export const NOME_DA_GUIA: Record<Guia["tipo"], string> = {
  DAS: "DAS",
  DARF: "DARF Unificado",
  TFE: "Taxa anual (TFE)",
};

/** "DAS (de outubro)" — e "estimado" até o faturamento ser confirmado. */
export function notaDaGuia(g: Guia): string {
  const { mes } = partesDaData(`${g.competencia}-01`);
  const de = g.tipo === "TFE" ? "" : ` de ${nomeDoMes(mes)}`;
  return `${NOME_DA_GUIA[g.tipo]}${de}${g.estimada ? " (estimado)" : ""}`;
}

/** O id do lançamento da guia: o dono usa o nome simples, os convidados levam o id. */
export const idDaGuia = (chave: string, usuarioId: string = "dono"): string =>
  usuarioId === "dono" ? `imposto-${chave}` : `imposto-${usuarioId}-${chave}`;

const vivo = (l: Lancamento) => !l.apagadoEm;

/** Quando a pessoa apaga uma guia de propósito, a marca do app fica nesta nota. */
export const APAGADA_PELO_APP_IMPOSTO = "imposto-vazio";

/**
 * O que escrever e o que apagar para as guias previstas ficarem em dia.
 *
 * Respeita o que a pessoa fez: guia apagada por ela não volta, guia confirmada
 * (paga) fica como está, e guia que ela acertou à mão (valor ou dia) não é
 * recalculada. Só escreve guias que ainda vão vencer.
 */
export function planoDosImpostos(opcoes: {
  existentes: readonly Lancamento[];
  guias: readonly Guia[];
  agora: string;
  hoje: string;
  usuarioId?: string;
}): { salvar: Lancamento[]; apagar: string[] } {
  const { existentes, guias, agora, hoje, usuarioId = "dono" } = opcoes;
  const porId = new Map(existentes.map((l) => [l.id, l]));
  const salvar: Lancamento[] = [];
  const queroIds = new Set<string>();

  for (const g of guias) {
    if (g.vencimento < hoje) continue;
    const id = idDaGuia(g.chave, usuarioId);
    queroIds.add(id);
    const atual = porId.get(id);
    if (atual?.apagadoEm && atual.fixoId !== APAGADA_PELO_APP_IMPOSTO) continue; // a pessoa apagou
    if (atual && vivo(atual) && !atual.previsto) continue; // já paga
    if (atual && vivo(atual) && atual.fixoId === IMPOSTO_AJUSTADO) continue; // acertada à mão
    const nota = notaDaGuia(g);
    // O app guarda reais inteiros: a guia é comparada e escrita já arredondada.
    // Comparar os centavos do cálculo (R$ 761,52) com o valor guardado (R$ 762)
    // nunca dava igual, e a guia era reescrita a cada sincronização.
    const valorCents = aoReal(g.valorCents);
    if (
      atual &&
      vivo(atual) &&
      atual.data === g.vencimento &&
      atual.valorCents === valorCents &&
      atual.nota === nota
    ) {
      continue;
    }
    salvar.push({
      id,
      data: g.vencimento,
      tipo: "SAIDA",
      valorCents,
      nota,
      categoria: "contas",
      previsto: true,
      rendaPropria: false,
      investimento: false,
      apartamento: false,
      credito: false,
      fixoId: IMPOSTO_DO_APP,
      criadoEm: atual?.criadoEm ?? agora,
      atualizadoEm: agora,
      apagadoEm: null,
    });
  }

  // Uma guia que o app escreveu e que deixou de existir (o DARF foi desligado,
  // por exemplo) sai, desde que ainda não tenha vencido e a pessoa não a tenha
  // acertado à mão.
  const apagar = existentes
    .filter(
      (l) =>
        l.id.startsWith("imposto-") &&
        vivo(l) &&
        l.previsto &&
        l.fixoId === IMPOSTO_DO_APP &&
        l.data >= hoje &&
        !queroIds.has(l.id),
    )
    .map((l) => l.id);

  return { salvar, apagar };
}

/** "AAAA-MM" de uma data. */
export const competenciaDe = (data: string): string => data.slice(0, 7);

/** O mês seguinte de uma competência "AAAA-MM". */
export function competenciaSeguinte(competencia: string): string {
  const { ano, mes } = partesDaData(`${competencia}-01`);
  const total = ano * 12 + (mes - 1) + 1;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Quando vence o DAS do faturamento de uma competência: dia 20 do mês seguinte, para o próximo dia útil. */
export function vencimentoDoDas(competencia: string): string {
  const { ano, mes } = partesDaData(`${competenciaSeguinte(competencia)}-01`);
  return proximoDiaUtil(
    montarData(ano, mes, Math.min(20, diasNoMes(ano, mes))),
  );
}

/** O nome do mês de uma competência: "dezembro". */
export function nomeDaCompetencia(competencia: string): string {
  return nomeDoMes(partesDaData(`${competencia}-01`).mes).toLowerCase();
}

/**
 * Qual faturamento pedir agora, se algum.
 *
 * Do dia 20 em diante, o do mês que está acabando (é quando as notas fecham).
 * Antes disso, o do mês passado, se ainda não foi confirmado e o DAS dele ainda
 * não venceu: é dele que o DAS dos próximos dias sai.
 */
export function competenciaParaConfirmar(
  hoje: string,
  confirmados: Record<string, number>,
): string | null {
  const atual = competenciaDe(hoje);
  const { ano, mes } = partesDaData(hoje);
  const anterior = mesAnterior(ano, mes);
  if (confirmados[anterior] === undefined && vencimentoDoDas(anterior) >= hoje)
    return anterior;
  if (partesDaData(hoje).dia >= 20 && confirmados[atual] === undefined)
    return atual;
  return null;
}
