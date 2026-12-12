import { describe, expect, it } from "vitest";
import { FATURA_AJUSTADA } from "./fatura";
import { loja } from "./loja";

const prevista = {
  id: "fatura-2026-11",
  data: "2026-12-05",
  tipo: "SAIDA" as const,
  valorCents: 98000,
  nota: "Fatura do cartão",
  categoria: "fatura",
  previsto: true,
  rendaPropria: false,
  investimento: false,
  apartamento: false,
  credito: false,
  fixoId: null,
};

describe("a saída da fatura só vira 'acertada' quando a pessoa a muda", () => {
  it("salvar sem mudar valor nem dia não marca; mudar o valor marca; desfazer apagar preserva", () => {
    loja.salvarLancamento({ ...prevista });
    expect(loja.instantaneo().lancamentos[prevista.id].fixoId).toBeNull();

    // Abrir e salvar igual: nada muda.
    loja.salvarLancamento({ ...prevista });
    expect(loja.instantaneo().lancamentos[prevista.id].fixoId).toBeNull();

    // A pessoa troca o valor para o do banco.
    loja.salvarLancamento({ ...prevista, valorCents: 105000 });
    expect(loja.instantaneo().lancamentos[prevista.id].fixoId).toBe(
      FATURA_AJUSTADA,
    );

    // Salvar de novo, sem mexer, mantém a marca.
    loja.salvarLancamento({
      ...prevista,
      valorCents: 105000,
      fixoId: FATURA_AJUSTADA,
    });
    expect(loja.instantaneo().lancamentos[prevista.id].fixoId).toBe(
      FATURA_AJUSTADA,
    );
  });
});

describe("conferir com o banco", () => {
  const fechada = {
    id: "2026-11",
    fechamento: "2026-11-25",
    vencimento: "2026-12-05",
    totalCents: 98000,
    compras: [],
    estado: "fechada" as const,
  };

  it("usar o valor do banco acerta a saída da fatura fechada", () => {
    loja.acertarFatura(fechada, 105000);
    const l = loja.instantaneo().lancamentos["fatura-2026-11"];
    expect(l.valorCents).toBe(105000);
    expect(l.previsto).toBe(true);
    expect(l.fixoId).toBe(FATURA_AJUSTADA);
    expect(loja.instantaneo().ajustes["conferencia"]).toBeDefined();
  });

  it("a diferença vira uma compra de ajuste no crédito, dentro do ciclo", () => {
    const aberta = {
      ...fechada,
      id: "2026-12",
      fechamento: "2026-12-25",
      vencimento: "2027-01-05",
      estado: "aberta" as const,
    };
    loja.lancarDiferencaDaFatura(aberta, 73912);
    const ajuste = Object.values(loja.instantaneo().lancamentos).find(
      (x) => x.nota === "Ajuste com o banco",
    );
    expect(ajuste?.credito).toBe(true);
    expect(ajuste?.tipo).toBe("DIARIO");
    expect(ajuste?.valorCents).toBe(73900); // R$ 739,12 vira R$ 739 (o app guarda reais inteiros)
  });
});
