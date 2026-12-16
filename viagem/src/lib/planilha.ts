/**
 * Planilhas: exportar as contas de um grupo e importar o que veio do Splitwise.
 * Funções puras — testadas em planilha.test.ts.
 */

// ---------------------------------------------------------------------------
// Ler CSV (com aspas, vírgulas e quebras de linha dentro de campo)
// ---------------------------------------------------------------------------

export function lerCsv(texto: string, separador = ","): string[][] {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  const t = texto.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === separador) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas.filter((l) => l.some((c) => c.trim() !== ""));
}

// ---------------------------------------------------------------------------
// Exportar (para Excel, Numbers e Google Planilhas em português)
// ---------------------------------------------------------------------------

/** `;` como separador e vírgula decimal: é o que o Excel em português espera. */
export function escreverCsv(linhas: (string | number)[][]): string {
  const celula = (v: string | number) => {
    const s = typeof v === "number" ? (v / 100).toFixed(2).replace(".", ",") : v;
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // O BOM faz o Excel reconhecer acentos.
  return "﻿" + linhas.map((l) => l.map(celula).join(";")).join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------------------
// Importar do Splitwise
// ---------------------------------------------------------------------------

export type LinhaSplitwise = {
  data: string;
  descricao: string;
  categoria: string;
  moeda: string;
  /** O custo original, em centavos. */
  custo: number;
  /** Efeito em cada pessoa, em centavos: positivo = emprestou; negativo = deve. */
  efeitos: Record<string, number>;
  ehPagamento: boolean;
};

export type ImportacaoSplitwise = { pessoas: string[]; linhas: LinhaSplitwise[]; ignoradas: number };

/** Categorias do Splitwise (em inglês, como vêm no export) → as nossas. */
const CATEGORIAS: [RegExp, string][] = [
  [/dining|restaurant|food/i, "comida"],
  [/liquor|alcohol|bar/i, "bebida"],
  [/groceries/i, "mercado"],
  [/gas\/fuel|fuel/i, "combustivel"],
  [/taxi|bus|train|plane|car|parking|transportation/i, "transporte"],
  [/hotel|lodging/i, "hospedagem"],
  [/rent|mortgage/i, "aluguel"],
  [/electricity|water|heat|tv|phone|internet|utilities|trash/i, "contas"],
  [/movies|music|games|sports|entertainment/i, "passeio"],
  [/clothing|electronics|household|furniture|shopping/i, "compras"],
  [/gifts/i, "presente"],
  [/medical|insurance/i, "saude"],
];

const centavos = (s: string) => {
  const n = Number(String(s).trim().replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};

/**
 * Lê o CSV que o Splitwise exporta ("Export as spreadsheet"):
 *
 *   Date,Description,Category,Cost,Currency,Ana,Bruno
 *   2026-12-05,Jantar,Dining out,300.00,BRL,200.00,-200.00   (exemplo)
 *
 * Cada coluna de pessoa traz o efeito líquido daquela despesa nela. O
 * Splitwise não exporta quem pagou quanto, só o efeito — e é o efeito que
 * importa para o saldo. A linha "Total balance" do fim é ignorada.
 */
export function lerSplitwise(texto: string): ImportacaoSplitwise {
  const linhas = lerCsv(texto);
  if (linhas.length < 2) throw new Error("A planilha está vazia.");
  const cab = linhas[0].map((c) => c.trim());
  const idx = (re: RegExp) => cab.findIndex((c) => re.test(c));
  const iData = idx(/^date$|^data$/i);
  const iDesc = idx(/^description$|^descri/i);
  const iCat = idx(/^category$|^categoria$/i);
  const iCusto = idx(/^cost$|^custo$|^valor$/i);
  const iMoeda = idx(/^currency$|^moeda$/i);
  if ([iData, iDesc, iCusto, iMoeda].some((i) => i < 0)) {
    throw new Error("Essa não parece a planilha do Splitwise (faltam as colunas Date, Description, Cost e Currency).");
  }
  const primeiraPessoa = Math.max(iData, iDesc, iCat, iCusto, iMoeda) + 1;
  const pessoas = cab.slice(primeiraPessoa).filter(Boolean);
  if (!pessoas.length) throw new Error("A planilha não traz as colunas das pessoas.");

  const saida: LinhaSplitwise[] = [];
  let ignoradas = 0;
  for (const l of linhas.slice(1)) {
    const descricao = (l[iDesc] ?? "").trim();
    const data = (l[iData] ?? "").trim().slice(0, 10);
    if (/^total balance$/i.test(descricao) || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      ignoradas++;
      continue;
    }
    const efeitos: Record<string, number> = {};
    pessoas.forEach((p, k) => {
      const v = centavos(l[primeiraPessoa + k] ?? "0");
      if (Number.isFinite(v) && v !== 0) efeitos[p] = v;
    });
    const soma = Object.values(efeitos).reduce((a, b) => a + b, 0);
    // O Splitwise arredonda cada célula; uma sobra de poucos centavos vai para quem mais emprestou.
    if (soma !== 0 && Math.abs(soma) <= pessoas.length) {
      const maior = Object.entries(efeitos).sort((a, b) => b[1] - a[1])[0];
      if (maior) efeitos[maior[0]] -= soma;
    } else if (soma !== 0) {
      ignoradas++;
      continue;
    }
    if (!Object.keys(efeitos).length) {
      ignoradas++;
      continue;
    }
    const catOriginal = (l[iCat] ?? "").trim();
    saida.push({
      data,
      descricao: descricao || "Sem descrição",
      categoria: CATEGORIAS.find(([re]) => re.test(catOriginal))?.[1] ?? "outro",
      moeda: (l[iMoeda] ?? "BRL").trim().toUpperCase() || "BRL",
      custo: Math.abs(centavos(l[iCusto] ?? "0")) || 0,
      efeitos,
      ehPagamento: /^payment$/i.test(catOriginal),
    });
  }
  return { pessoas, linhas: saida, ignoradas };
}

/**
 * Uma linha importada vira despesa assim: quem tem efeito positivo "pagou" esse
 * valor; quem tem negativo "deve" esse valor. O total mostrado é o que mudou de
 * mãos (não o custo original), mas cada saldo fica exatamente como no Splitwise.
 */
export function comoDespesa(l: LinhaSplitwise) {
  const pagadores = Object.entries(l.efeitos).filter(([, v]) => v > 0).map(([p, v]) => ({ pessoa: p, valor: v }));
  const partes = Object.entries(l.efeitos).filter(([, v]) => v < 0).map(([p, v]) => ({ pessoa: p, valor: -v }));
  const total = pagadores.reduce((a, p) => a + p.valor, 0);
  return { total, pagadores, partes };
}
