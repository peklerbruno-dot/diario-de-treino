import type { jsPDF } from "jspdf";
import { nomeDaCategoria, type Categoria } from "./categorias";
import { dataCurta, reais, textoSeguro, type Relatorio } from "./relatorio";
import { NOME_DO_TIPO } from "./tipos";

/**
 * O relatório em PDF: o que o app tinha, num arquivo que não depende do app.
 *
 * A biblioteca é carregada só quando o botão é tocado (é a única parte pesada
 * do app, e quase ninguém precisa dela). Tudo é desenhado em Helvetica, que tem
 * os acentos do português; o que a fonte não desenha é tirado por `textoSeguro`.
 */
const MARGEM = 14;
const LARGURA = 210;
const ALTURA = 297;
const RODAPE = 12;

interface Coluna {
  titulo: string;
  largura: number;
  direita?: boolean;
}

export async function gerarPdfDoRelatorio(
  r: Relatorio,
  categorias: Categoria[],
): Promise<ArrayBuffer> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = MARGEM;

  const quebraSeFaltar = (altura: number) => {
    if (y + altura > ALTURA - MARGEM - RODAPE) {
      doc.addPage();
      y = MARGEM;
      return true;
    }
    return false;
  };

  const titulo = (texto: string) => {
    quebraSeFaltar(14);
    y += 4;
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(20);
    doc.text(texto, MARGEM, y);
    y += 6;
  };

  const paragrafo = (texto: string, tamanho = 10) => {
    doc.setFont("helvetica", "normal").setFontSize(tamanho).setTextColor(60);
    const linhas = doc.splitTextToSize(texto, LARGURA - 2 * MARGEM) as string[];
    for (const linha of linhas) {
      quebraSeFaltar(5);
      doc.text(linha, MARGEM, y);
      y += 4.6;
    }
  };

  const cortar = (texto: string, largura: number) => {
    const limpo = textoSeguro(texto);
    if (doc.getTextWidth(limpo) <= largura) return limpo;
    let s = limpo;
    while (s.length > 1 && doc.getTextWidth(s + "...") > largura)
      s = s.slice(0, -1);
    return s + "...";
  };

  const tabela = (colunas: Coluna[], linhas: string[][], tamanho = 8.5) => {
    const cabecalho = () => {
      quebraSeFaltar(10);
      doc.setFont("helvetica", "bold").setFontSize(tamanho).setTextColor(90);
      let x = MARGEM;
      for (const c of colunas) {
        doc.text(c.titulo, c.direita ? x + c.largura - 1 : x + 1, y, {
          align: c.direita ? "right" : "left",
        });
        x += c.largura;
      }
      y += 1.6;
      doc
        .setDrawColor(180)
        .setLineWidth(0.2)
        .line(MARGEM, y, LARGURA - MARGEM, y);
      y += 3.8;
    };
    cabecalho();
    doc.setFont("helvetica", "normal").setFontSize(tamanho).setTextColor(20);
    for (const linha of linhas) {
      if (quebraSeFaltar(5)) {
        cabecalho();
        doc
          .setFont("helvetica", "normal")
          .setFontSize(tamanho)
          .setTextColor(20);
      }
      let x = MARGEM;
      linha.forEach((celula, i) => {
        const c = colunas[i];
        const texto = cortar(celula, c.largura - 2);
        doc.text(texto, c.direita ? x + c.largura - 1 : x + 1, y, {
          align: c.direita ? "right" : "left",
        });
        x += c.largura;
      });
      y += 4.4;
    }
    y += 2;
  };

  // ---------------------------------------------------------------- capa
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(20);
  doc.text("Finanças do BP", MARGEM, y + 4);
  doc.setFont("helvetica", "normal").setFontSize(12).setTextColor(90);
  doc.text("Relatório e backup", MARGEM, y + 11);
  y += 20;
  paragrafo(`Gerado em ${dataCurta(r.geradoEm)}.`);
  paragrafo(
    r.periodo
      ? `Lançamentos de ${dataCurta(r.periodo.de)} até ${dataCurta(r.periodo.ate)}: ${r.totalDeLancamentos} no total (reais e previstos).`
      : "Nenhum lançamento real registrado.",
  );
  paragrafo(
    "Este arquivo guarda os números do app antes de recomeçar. O backup em JSON, baixado junto, " +
      "é o que o app consegue restaurar; este PDF é para ler.",
  );

  // ------------------------------------------------------------ resumo
  if (r.meses.length > 0) {
    titulo(`Resumo dos últimos ${r.meses.length} meses`);
    tabela(
      [
        { titulo: "Mês", largura: 38 },
        { titulo: "Entradas", largura: 29, direita: true },
        { titulo: "Saídas", largura: 29, direita: true },
        { titulo: "Pix/débito", largura: 29, direita: true },
        { titulo: "Crédito", largura: 29, direita: true },
        { titulo: "Saldo final", largura: 28, direita: true },
      ],
      [...r.meses]
        .reverse()
        .map((m) => [
          m.nome,
          reais(m.entradasCents),
          reais(m.saidasCents),
          reais(m.diarioCents),
          reais(m.creditoCents),
          reais(m.saldoFinalCents),
        ]),
      9,
    );
    paragrafo(
      "Saídas: contas e compromissos, e o pagamento da fatura. Pix/débito: gastos do dia a dia pagos na hora. " +
        "Crédito: compras no cartão (vão para a fatura). Saldo final: o que o app mostrava na conta no último dia.",
      8.5,
    );
  }

  // ------------------------------------------------------ por categoria
  if (r.porCategoria.length > 0) {
    titulo("Onde o dinheiro foi (últimos 6 meses, crédito incluído)");
    const total = r.porCategoria.reduce((t, c) => t + c.totalCents, 0);
    tabela(
      [
        { titulo: "Categoria", largura: 90 },
        { titulo: "Total", largura: 40, direita: true },
        { titulo: "%", largura: 25, direita: true },
      ],
      r.porCategoria.map((c) => [
        c.nome,
        reais(c.totalCents),
        total > 0 ? `${Math.round((c.totalCents / total) * 100)}%` : "",
      ]),
      9,
    );
  }

  // ----------------------------------------------------------- faturas
  if (r.faturas.length > 0) {
    titulo("Faturas do cartão");
    tabela(
      [
        { titulo: "Vencimento", largura: 38 },
        { titulo: "Fechamento", largura: 38 },
        { titulo: "Compras", largura: 24, direita: true },
        { titulo: "Total", largura: 34, direita: true },
        { titulo: "Situação", largura: 48 },
      ],
      r.faturas.map((f) => [
        dataCurta(f.vencimento),
        dataCurta(f.fechamento),
        String(f.compras.length),
        reais(f.totalCents),
        f.estado === "paga"
          ? "paga / encerrada"
          : f.estado === "fechada"
            ? "fechada"
            : "aberta",
      ]),
      9,
    );
  }

  // ------------------------------------------------------------- fixos
  if (r.fixos.length > 0) {
    titulo("Fixos cadastrados");
    tabela(
      [
        { titulo: "Descrição", largura: 70 },
        { titulo: "Tipo", largura: 28 },
        { titulo: "Dia", largura: 22 },
        { titulo: "Valor", largura: 34, direita: true },
        { titulo: "Ativo", largura: 28 },
      ],
      r.fixos.map((f) => [
        f.nota || "(sem nome)",
        NOME_DO_TIPO[f.tipo],
        f.dia === 0 ? "todo dia" : String(f.dia),
        reais(f.valorCents),
        f.ativo === false ? "desligado" : "sim",
      ]),
      9,
    );
  }

  // ------------------------------------------------------- lançamentos
  titulo(`Todos os lançamentos (${r.totalDeLancamentos})`);
  tabela(
    [
      { titulo: "Data", largura: 22 },
      { titulo: "Tipo", largura: 18 },
      { titulo: "Valor", largura: 26, direita: true },
      { titulo: "Nota", largura: 58 },
      { titulo: "Categoria", largura: 34 },
      { titulo: "Obs.", largura: 24 },
    ],
    r.lancamentos.map((l) => [
      dataCurta(l.data),
      NOME_DO_TIPO[l.tipo],
      reais(l.valorCents),
      l.nota ?? "",
      l.categoria ? nomeDaCategoria(categorias, l.categoria) : "",
      [l.credito ? "crédito" : "", l.previsto ? "previsto" : ""]
        .filter(Boolean)
        .join(", "),
    ]),
    8,
  );

  // ---------------------------------------------------------- rodapé
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(130);
    doc.text(`Finanças do BP - ${dataCurta(r.geradoEm)}`, MARGEM, ALTURA - 8);
    doc.text(`${p} / ${paginas}`, LARGURA - MARGEM, ALTURA - 8, {
      align: "right",
    });
  }

  return doc.output("arraybuffer");
}

export type { jsPDF };
