import { calcularAnoEncadeado } from "./calculo";
import { nomeDaCategoria } from "./categorias";
import type { Categoria } from "./categorias";
import { nomeDoMes, partesDaData } from "./datas";
import { faturasDoCartao, lerCartao, type Fatura } from "./fatura";
import type { Fixo, Lancamento } from "./tipos";

/**
 * O que vai no relatório de despedida: tudo o que o app sabe, em números que
 * uma pessoa lê. É função pura — recebe os dados e devolve linhas — para o PDF
 * só ter de desenhar, e para dar para testar sem navegador.
 */
export interface EntradaDoRelatorio {
  lancamentos: Lancamento[]; // só os vivos
  fixos: Fixo[]; // só os vivos
  ajustes: Record<string, { valor: string }>;
  categorias: Categoria[];
  saldosIniciais: Record<number, number>;
  rateioAptoPercent: number;
  usuarioId: string;
  hoje: string;
}

export interface LinhaDoMes {
  ano: number;
  mes: number;
  nome: string;
  entradasCents: number;
  saidasCents: number;
  /** Pix, débito e dinheiro do dia a dia. */
  diarioCents: number;
  creditoCents: number;
  /** O saldo da conta no fim do mês (o encadeado, como o app mostra). */
  saldoFinalCents: number;
}

export interface Relatorio {
  geradoEm: string;
  meses: LinhaDoMes[];
  porCategoria: { nome: string; totalCents: number }[];
  faturas: Fatura[];
  fixos: Fixo[];
  lancamentos: Lancamento[];
  totalDeLancamentos: number;
  periodo: { de: string; ate: string } | null;
}

/** Quantos meses aparecem no resumo e quantos entram na conta por categoria. */
export const MESES_NO_RESUMO = 18;
export const MESES_POR_CATEGORIA = 6;

const real = (l: Lancamento) => !l.previsto;

export function montarRelatorio(e: EntradaDoRelatorio): Relatorio {
  const reais = e.lancamentos.filter(real);
  const anos = [
    ...new Set(
      e.lancamentos
        .map((l) => Number(l.data.slice(0, 4)))
        .filter(Number.isFinite),
    ),
  ].sort((a, b) => a - b);

  // Os meses com algum lançamento de verdade, até o mês de hoje.
  const mesAtual = e.hoje.slice(0, 7);
  const comMovimento = new Set(reais.map((l) => l.data.slice(0, 7)));
  const meses: LinhaDoMes[] = [];
  for (const ano of anos) {
    const calculado = calcularAnoEncadeado({
      ano,
      lancamentos: e.lancamentos,
      saldosIniciais: e.saldosIniciais,
      rateioAptoPercent: e.rateioAptoPercent,
      hoje: e.hoje,
    });
    for (const m of calculado.meses) {
      const chave = `${ano}-${String(m.mes).padStart(2, "0")}`;
      if (chave > mesAtual || !comMovimento.has(chave)) continue;
      meses.push({
        ano,
        mes: m.mes,
        nome: `${nomeDoMes(m.mes)} ${ano}`,
        entradasCents: m.totais.entradasCents,
        saidasCents: m.totais.saidasCents,
        diarioCents: m.totais.diarioCents,
        creditoCents: m.totais.creditoCents,
        saldoFinalCents: m.totais.saldoFechamentoCents,
      });
    }
  }
  const recentes = meses.slice(-MESES_NO_RESUMO);

  // Gastos por categoria nos últimos meses (crédito incluído: é gasto também).
  const ultimos = new Set(
    meses
      .slice(-MESES_POR_CATEGORIA)
      .map((m) => `${m.ano}-${String(m.mes).padStart(2, "0")}`),
  );
  const soma = new Map<string, number>();
  for (const l of reais) {
    // O pagamento da fatura não é gasto: as compras dela já estão aqui.
    if (
      l.tipo === "ENTRADA" ||
      l.id.startsWith("fatura-") ||
      !ultimos.has(l.data.slice(0, 7))
    )
      continue;
    const nome = l.categoria
      ? nomeDaCategoria(e.categorias, l.categoria)
      : "Sem categoria";
    soma.set(nome, (soma.get(nome) ?? 0) + l.valorCents);
  }
  const porCategoria = [...soma.entries()]
    .map(([nome, totalCents]) => ({ nome, totalCents }))
    .sort((a, b) => b.totalCents - a.totalCents);

  const cartao = lerCartao(e.ajustes["cartao"]?.valor);
  const faturas = cartao
    ? faturasDoCartao(e.lancamentos, cartao, e.hoje, e.usuarioId)
    : [];

  const ordenados = [...e.lancamentos].sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      (a.criadoEm ?? "").localeCompare(b.criadoEm ?? ""),
  );
  const periodo = reais.length
    ? {
        de: reais.reduce((m, l) => (l.data < m ? l.data : m), reais[0].data),
        ate: reais.reduce((m, l) => (l.data > m ? l.data : m), reais[0].data),
      }
    : null;

  return {
    geradoEm: e.hoje,
    meses: recentes,
    porCategoria,
    faturas,
    fixos: e.fixos,
    lancamentos: ordenados,
    totalDeLancamentos: ordenados.length,
    periodo,
  };
}

/**
 * "R$ 1.234" com espaço comum e traço comum: o PDF usa uma fonte que só tem os
 * caracteres do alfabeto latino básico, e o espaço fino do `Intl` virava lixo.
 */
export function reais(cents: number): string {
  const inteiro = Math.round(cents / 100);
  const texto = Math.abs(inteiro)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${inteiro < 0 ? "-" : ""}R$ ${texto}`;
}

/** Tira o que a fonte do PDF não desenha (emoji, símbolos) e as quebras de linha. */
export function textoSeguro(texto: string | null | undefined): string {
  return (texto ?? "")
    .replace(/\r?\n|\r/g, " ")
    .replace(/[^\u0020-\u00FF]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

export const dataCurta = (data: string): string => {
  const { ano, mes, dia } = partesDaData(data);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
};
