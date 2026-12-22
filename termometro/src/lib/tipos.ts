export type Tipo = "ENTRADA" | "SAIDA" | "DIARIO";

export const TIPOS: Tipo[] = ["ENTRADA", "SAIDA", "DIARIO"];

export const NOME_DO_TIPO: Record<Tipo, string> = {
  ENTRADA: "Entrada",
  SAIDA: "Débito/Pix",
  DIARIO: "Diário",
};

/** O que cada coluna quer dizer, na primeira vez que a pessoa abre o app. */
export const EXPLICACAO_DO_TIPO: Record<Tipo, string> = {
  ENTRADA: "Dinheiro que entrou: salário, freela, reembolso.",
  // Uma linha só: na folha de lançar, cada linha a mais empurrava o teclado
  // para fora da tela do iPhone.
  SAIDA: "Sai da conta na hora: Pix, débito, contas.",
  DIARIO: "Gasto do dia a dia: mercado, almoço, farmácia.",
};

export interface Lancamento {
  id: string;
  data: string; // "2026-01-14"
  tipo: Tipo;
  valorCents: number;
  nota?: string | null;
  /** Para onde o dinheiro foi. Nulo é "sem categoria", e é uma resposta válida. */
  categoria?: string | null;
  previsto?: boolean;
  rendaPropria?: boolean;
  investimento?: boolean;
  apartamento?: boolean;
  /** Compra no cartão de crédito: sai da conta só no vencimento da fatura. */
  credito?: boolean;
  fixoId?: string | null;
  criadoEm?: string;
  atualizadoEm?: string;
  apagadoEm?: string | null;
}

export interface Fixo {
  id: string;
  tipo: Tipo;
  /** 1 a 31; 0 = todo dia. É o recuo de `repeticao`. */
  dia: number;
  /** A regra de quando ele cai, quando não é um dia do mês. Ver `lib/repeticao`. */
  repeticao?: string | null;
  valorCents: number;
  nota?: string | null;
  /** A categoria que os lançamentos nascidos deste fixo herdam. */
  categoria?: string | null;
  rendaPropria?: boolean;
  investimento?: boolean;
  apartamento?: boolean;
  ativo?: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
  apagadoEm?: string | null;
}

export interface Ajustes {
  /** Saldo com que o ano começa — na planilha era a última célula de dezembro anterior. */
  saldoInicialCents: number;
  ano: number;
  /** Quanto das saídas do apartamento é da outra pessoa, em % (a planilha usava 40). */
  rateioAptoPercent: number;
}

export const AJUSTES_PADRAO: Ajustes = {
  saldoInicialCents: 0,
  ano: new Date().getFullYear(),
  rateioAptoPercent: 40,
};
