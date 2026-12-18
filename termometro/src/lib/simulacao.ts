import { calcularAnoEncadeado, sobraPorDia } from "./calculo";
import { diasNoMes, mesesDepois, montarData, partesDaData } from "./datas";
import { dividirEmParcelas } from "./dinheiro";
import {
  faturaPorDia,
  faturasDoCartao,
  limiteUsado,
  type Cartao,
} from "./fatura";
import type { Lancamento } from "./tipos";

/**
 * "E se eu comprar R$ X (em N vezes)?" — a mesma conta das telas, com a
 * compra de mentira somada, sem gravar nada.
 *
 * Responde o que importa para decidir: quanto sobra no fim do mês (a Sobra do
 * Mês e do Hoje), quanto dá por dia, como ficam as faturas que a compra toca e
 * o limite livre. As parcelas caem uma por mês a partir de hoje, como no
 * parcelado de verdade.
 */
export interface Compra {
  /** O valor TOTAL da compra, em centavos. */
  totalCents: number;
  /** 1 = à vista. Só vale no crédito. */
  vezes: number;
  credito: boolean;
}

export interface EntradaDaSimulacao {
  lancamentos: Lancamento[]; // só os vivos
  saldosIniciais: Record<number, number>;
  rateioAptoPercent: number;
  cartao: Cartao | null;
  hoje: string;
  usuarioId?: string;
}

export interface Retrato {
  sobraNoFimCents: number;
  porDiaCents: number | null;
  noVermelho: boolean;
  limiteLivreCents: number | null;
}

export interface ResultadoDaSimulacao {
  antes: Retrato;
  depois: Retrato;
  /** O valor de cada parcela (ou da compra à vista). */
  parcelaCents: number;
  /** As faturas que mudam: vencimento, antes e depois. */
  faturas: { vencimento: string; antesCents: number; depoisCents: number }[];
}

/** As linhas de mentira: uma por parcela no crédito, ou uma só no débito/Pix. */
export function lancamentosDaCompra(
  compra: Compra,
  hoje: string,
): Lancamento[] {
  const vezes = compra.credito
    ? Math.max(1, Math.min(48, Math.floor(compra.vezes)))
    : 1;
  const valores = dividirEmParcelas(compra.totalCents, vezes);
  return Array.from({ length: vezes }, (_, k) => ({
    id: `simulada-${k}`,
    data: mesesDepois(hoje, k),
    tipo: "DIARIO" as const,
    valorCents: valores[k],
    nota: null,
    categoria: null,
    previsto: false,
    rendaPropria: false,
    investimento: false,
    apartamento: false,
    credito: compra.credito,
    fixoId: null,
  }));
}

function retrato(e: EntradaDaSimulacao, lancamentos: Lancamento[]): Retrato {
  const { ano, mes } = partesDaData(e.hoje);
  const calculado = calcularAnoEncadeado({
    ano,
    lancamentos,
    saldosIniciais: e.saldosIniciais,
    rateioAptoPercent: e.rateioAptoPercent,
    hoje: e.hoje,
  });
  const doMes = calculado.meses[mes - 1];
  const fim = montarData(ano, mes, diasNoMes(ano, mes));
  const naFaturaNoFim = e.cartao
    ? faturaPorDia(
        [fim],
        [doMes.totais.saldoFechamentoCents],
        lancamentos,
        e.cartao,
        e.usuarioId,
      )[0].faturaCents
    : 0;
  const sobra = sobraPorDia(calculado, e.hoje, naFaturaNoFim);
  const limite = e.cartao?.limiteCents
    ? e.cartao.limiteCents -
      limiteUsado(
        faturasDoCartao(lancamentos, e.cartao, e.hoje, e.usuarioId).filter(
          (f) => f.estado !== "paga",
        ),
      )
    : null;
  return {
    sobraNoFimCents: doMes.totais.saldoFechamentoCents - naFaturaNoFim,
    porDiaCents: sobra ? sobra.porDiaCents : null,
    noVermelho: sobra ? sobra.noVermelho : false,
    limiteLivreCents: limite,
  };
}

export function simularCompra(
  e: EntradaDaSimulacao,
  compra: Compra,
): ResultadoDaSimulacao {
  const extras = lancamentosDaCompra(compra, e.hoje);
  const com = [...e.lancamentos, ...extras];
  const faturasAntes = e.cartao
    ? faturasDoCartao(e.lancamentos, e.cartao, e.hoje, e.usuarioId)
    : [];
  const faturasDepois = e.cartao
    ? faturasDoCartao(com, e.cartao, e.hoje, e.usuarioId)
    : [];
  const antesPorVencimento = new Map(
    faturasAntes.map((f) => [f.vencimento, f.totalCents]),
  );
  const faturas = faturasDepois
    .filter((f) => f.totalCents !== (antesPorVencimento.get(f.vencimento) ?? 0))
    .map((f) => ({
      vencimento: f.vencimento,
      antesCents: antesPorVencimento.get(f.vencimento) ?? 0,
      depoisCents: f.totalCents,
    }))
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  return {
    antes: retrato(e, e.lancamentos),
    depois: retrato(e, com),
    parcelaCents: extras[0]?.valorCents ?? 0,
    faturas,
  };
}
