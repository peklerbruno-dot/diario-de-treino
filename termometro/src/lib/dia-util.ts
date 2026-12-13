import { diaDaSemana, montarData, somarDias } from "./datas";

/**
 * Dia útil, com os feriados nacionais.
 *
 * Os impostos da empresa vencem "dia 20", mas quando o dia 20 cai no sábado, no
 * domingo ou num feriado o vencimento muda: o DAS vai para o PRÓXIMO dia útil e
 * o DARF para o dia útil ANTERIOR (foi o que os boletos mostraram em junho,
 * setembro e novembro de 2026). Só entram os feriados nacionais — os de estado
 * e de cidade variam e errar por excesso seria pior que a regra simples.
 */

/** Os feriados nacionais de data fixa: "MM-DD". */
const FERIADOS_FIXOS = [
  "01-01", // Confraternização Universal
  "04-21", // Tiradentes
  "05-01", // Dia do Trabalho
  "09-07", // Independência
  "10-12", // Nossa Senhora Aparecida
  "11-02", // Finados
  "11-15", // Proclamação da República
  "11-20", // Consciência Negra (nacional desde 2024)
  "12-25", // Natal
];

/** O domingo de Páscoa, pelo algoritmo de Meeus/Jones/Butcher. */
function pascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return montarData(ano, mes, dia);
}

export function feriadosNacionais(ano: number): Set<string> {
  const lista = FERIADOS_FIXOS.map((md) => `${ano}-${md}`);
  lista.push(somarDias(pascoa(ano), -2)); // Sexta-feira Santa
  return new Set(lista);
}

export function ehDiaUtil(data: string): boolean {
  const dow = diaDaSemana(data);
  if (dow === 0 || dow === 6) return false;
  return !feriadosNacionais(Number(data.slice(0, 4))).has(data);
}

/** A própria data, se for dia útil; senão o próximo. */
export function proximoDiaUtil(data: string): string {
  let d = data;
  while (!ehDiaUtil(d)) d = somarDias(d, 1);
  return d;
}

/** A própria data, se for dia útil; senão o anterior. */
export function diaUtilAnterior(data: string): string {
  let d = data;
  while (!ehDiaUtil(d)) d = somarDias(d, -1);
  return d;
}
