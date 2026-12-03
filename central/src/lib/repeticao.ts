import { somarDias } from "./datas";

/** Como uma tarefa pode se repetir. */
export const REPETICOES = [
  { id: "diaria", nome: "Todo dia" },
  { id: "dias-uteis", nome: "Dias úteis" },
  { id: "semanal", nome: "Toda semana" },
  { id: "mensal", nome: "Todo mês" },
] as const;

export type Repeticao = (typeof REPETICOES)[number]["id"];

export const ehRepeticao = (r: string | null | undefined): r is Repeticao => REPETICOES.some((x) => x.id === r);

/**
 * O próximo prazo de uma tarefa que se repete, contado a partir do prazo
 * dela (ou de hoje, se não tinha) e nunca antes de amanhã: concluir uma
 * tarefa atrasada não cria outra já atrasada. Dias "AAAA-MM-DD". Puro.
 */
export function proximaOcorrencia(r: Repeticao, base: string, hoje: string): string {
  const passo = (d: string): string => {
    if (r === "diaria") return somarDias(d, 1);
    if (r === "semanal") return somarDias(d, 7);
    if (r === "mensal") {
      const [a, m, dia] = d.split("-").map(Number);
      const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
      return new Date(Date.UTC(a, m, Math.min(dia, ultimo))).toISOString().slice(0, 10);
    }
    // Dias úteis: pula sábado e domingo.
    let p = somarDias(d, 1);
    while ([0, 6].includes(new Date(`${p}T12:00:00Z`).getUTCDay())) p = somarDias(p, 1);
    return p;
  };
  let p = passo(base);
  while (p <= hoje) p = passo(p);
  return p;
}
