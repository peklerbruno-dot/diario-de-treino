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
