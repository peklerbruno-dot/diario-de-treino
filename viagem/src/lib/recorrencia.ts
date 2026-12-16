import { somarDias, somarMeses } from "./datas";

/**
 * Datas das despesas que se repetem. A conta parte sempre da data âncora (a
 * primeira) e não da anterior: assim um aluguel do dia 31 volta a ser dia 31
 * em março, em vez de ficar preso no 28 depois de fevereiro.
 */

export type Frequencia = "semanal" | "mensal" | "anual";
export const FREQUENCIAS: { valor: Frequencia; nome: string }[] = [
  { valor: "semanal", nome: "Toda semana" },
  { valor: "mensal", nome: "Todo mês" },
  { valor: "anual", nome: "Todo ano" },
];
export const ehFrequencia = (f: string): f is Frequencia => f === "semanal" || f === "mensal" || f === "anual";

/** A n-ésima ocorrência depois da âncora (n = 1 é a primeira repetição). */
export function ocorrencia(ancora: string, frequencia: Frequencia, n: number): string {
  if (frequencia === "semanal") return somarDias(ancora, 7 * n);
  const dia = Number(ancora.slice(8, 10));
  return somarMeses(ancora, frequencia === "mensal" ? n : 12 * n, dia);
}

/**
 * As datas que já venceram até `hoje`, a partir da repetição número `n`.
 * Com teto, para um cron que ficou parado meses não lançar cem despesas.
 */
export function vencidas(ancora: string, frequencia: Frequencia, n: number, hoje: string, teto = 6) {
  const datas: string[] = [];
  let k = n;
  while (datas.length < teto) {
    const d = ocorrencia(ancora, frequencia, k);
    if (d > hoje) break;
    datas.push(d);
    k++;
  }
  return { datas, proximoN: k, proxima: ocorrencia(ancora, frequencia, k) };
}
