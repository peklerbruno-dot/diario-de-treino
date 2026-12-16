import { previstosSubstituidos } from "./calculo";
import { nomeDaCategoria, type Categoria } from "./categorias";
import type { Lancamento, Tipo } from "./tipos";

/**
 * Quanto foi para cada lugar.
 *
 * O saldo responde "quanto sobrou". Isto responde "sobrou pouco por quê" — e é
 * a pergunta que faz alguém mudar alguma coisa, porque ela aponta para um lugar
 * onde dá para mexer.
 */
export interface TotalDaCategoria {
  id: string;
  nome: string;
  centavos: number;
  /** Quantos lançamentos entraram nesta linha. */
  quantos: number;
  /** Fatia do total do tipo, de 0 a 1 — é ela que desenha a barra. */
  parte: number;
}

export interface TotaisPorCategoria {
  tipo: Tipo;
  /** Tudo o que entrou no tipo, com categoria ou sem. */
  totalCents: number;
  categorias: TotalDaCategoria[];
}

const SEM = "__sem__";

/** A saída que paga a fatura do cartão: a do app ou uma lançada à mão como "Fatura". */
export const ehPagamentoDeFatura = (l: Lancamento): boolean =>
  l.tipo === "SAIDA" &&
  (l.id.startsWith("fatura-") || l.categoria === "fatura");

/**
 * Agrupa por categoria, de maior para menor.
 *
 * O que não tem categoria conta no total, mas não vira linha: a lista é "para
 * onde foi", e "não sei" não é um lugar. As fatias são sobre o que tem
 * categoria, para as barras compararem só o que dá para comparar.
 *
 * Previsto entra junto de propósito. Metade do mês que vem é previsão, e uma
 * tela que só contasse o confirmado responderia sobre um mês pela metade — no
 * dia 3, praticamente sobre nada.
 */
export function totaisPorCategoria(
  lancamentos: readonly Lancamento[],
  categorias: readonly Categoria[],
  tipo: Tipo,
  /** Com a data de hoje, a estimativa do diário de hoje e de antes não entra. */
  hoje?: string,
  /**
   * Com o cartão cadastrado, as compras no crédito já estão no Diário: o
   * pagamento da fatura, no Débito/Pix, seria o mesmo dinheiro contado de novo.
   */
  semPagamentoDeFatura = false,
): TotaisPorCategoria {
  const soma = new Map<string, { centavos: number; quantos: number }>();
  let total = 0;
  // O previsto do diário que um gasto real já substituiu não entra: seria o
  // mesmo dia contado duas vezes.
  const substituidos =
    tipo === "DIARIO" ? previstosSubstituidos(lancamentos, hoje) : null;

  for (const l of lancamentos) {
    if (l.tipo !== tipo || l.apagadoEm) continue;
    if (semPagamentoDeFatura && ehPagamentoDeFatura(l)) continue;
    if (substituidos?.has(l.id)) continue;
    const chave = l.categoria || SEM;
    const atual = soma.get(chave) ?? { centavos: 0, quantos: 0 };
    atual.centavos += l.valorCents;
    atual.quantos += 1;
    soma.set(chave, atual);
    total += l.valorCents;
  }

  const comCategoria = total - (soma.get(SEM)?.centavos ?? 0);
  const lista: TotalDaCategoria[] = [...soma.entries()]
    .filter(([id]) => id !== SEM)
    .map(([id, { centavos, quantos }]) => ({
      id,
      nome: nomeDaCategoria(categorias as Categoria[], id),
      centavos,
      quantos,
      parte: comCategoria > 0 ? centavos / comCategoria : 0,
    }));

  // Do maior para o menor: é onde está o dinheiro que a pessoa veio ver. Empate
  // desempata pelo nome, para a lista não dançar a cada recálculo.
  lista.sort(
    (a, b) => b.centavos - a.centavos || a.nome.localeCompare(b.nome, "pt-BR"),
  );

  return { tipo, totalCents: total, categorias: lista };
}

/** Os lançamentos de um mês, ou do ano inteiro quando o mês é nulo. */
export function doPeriodo(
  lancamentos: readonly Lancamento[],
  ano: number,
  mes: number | null,
): Lancamento[] {
  const prefixo =
    mes === null ? `${ano}-` : `${ano}-${String(mes).padStart(2, "0")}-`;
  return lancamentos.filter((l) => l.data.startsWith(prefixo));
}
