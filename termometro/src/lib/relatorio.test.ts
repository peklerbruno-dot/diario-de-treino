import { describe, expect, it } from "vitest";
import { montarRelatorio, reais, textoSeguro } from "./relatorio";
import { gerarPdfDoRelatorio } from "./relatorio-pdf";
import type { Lancamento } from "./tipos";

const l = (
  id: string,
  data: string,
  tipo: Lancamento["tipo"],
  valor: number,
  extras: Partial<Lancamento> = {},
): Lancamento => ({
  id,
  data,
  tipo,
  valorCents: valor * 100,
  nota: null,
  categoria: null,
  previsto: false,
  rendaPropria: false,
  investimento: false,
  apartamento: false,
  credito: false,
  fixoId: null,
  criadoEm: "2026-01-01T00:00:00.000Z",
  atualizadoEm: "2026-01-01T00:00:00.000Z",
  apagadoEm: null,
  ...extras,
});

const entrada = (lancamentos: Lancamento[]) => ({
  lancamentos,
  fixos: [],
  ajustes: { cartao: { valor: JSON.stringify({ fecha: 25, vence: 5 }) } },
  categorias: [],
  saldosIniciais: { 2026: 100000 },
  rateioAptoPercent: 0,
  usuarioId: "dono",
  hoje: "2026-12-12",
});

describe("relatório", () => {
  it("formata o dinheiro com caracteres que o PDF desenha", () => {
    expect(reais(123456)).toBe("R$ 1.235");
    expect(reais(-50000)).toBe("-R$ 500");
    expect(reais(0)).toBe("R$ 0");
    expect(textoSeguro("Almoço 😀\nbom")).toBe("Almoço bom");
  });

  it("resume só os meses com movimento, até o mês de hoje", () => {
    const r = montarRelatorio(
      entrada([
        l("a", "2026-10-05", "ENTRADA", 5000),
        l("b", "2026-10-06", "SAIDA", 1000),
        l("c", "2026-12-01", "DIARIO", 80, { credito: true }),
        l("d", "2027-02-01", "SAIDA", 999, { previsto: true }),
      ]),
    );
    expect(r.meses.map((m) => m.mes)).toEqual([10, 12]);
    const out = r.meses.find((m) => m.mes === 10)!;
    expect(out.entradasCents).toBe(500000);
    expect(out.saidasCents).toBe(100000);
    const dez = r.meses.find((m) => m.mes === 12)!;
    expect(dez.creditoCents).toBe(8000);
    expect(r.totalDeLancamentos).toBe(4);
  });

  it("agrupa os gastos por categoria, crédito incluído", () => {
    const r = montarRelatorio(
      entrada([
        l("a", "2026-12-01", "DIARIO", 30, { categoria: "comida" }),
        l("b", "2026-12-02", "DIARIO", 70, {
          categoria: "comida",
          credito: true,
        }),
        l("c", "2026-12-03", "ENTRADA", 999),
      ]),
    );
    expect(r.porCategoria).toHaveLength(1);
    expect(r.porCategoria[0].totalCents).toBe(10000);
  });

  it("não conta o pagamento da fatura como gasto de categoria", () => {
    const r = montarRelatorio(
      entrada([
        l("a", "2026-12-01", "DIARIO", 100, {
          categoria: "comida",
          credito: true,
        }),
        l("fatura-2026-11", "2026-12-05", "SAIDA", 100, {
          categoria: "fatura",
        }),
      ]),
    );
    expect(r.porCategoria.map((c) => c.totalCents)).toEqual([10000]);
  });

  it("gera um PDF de verdade", async () => {
    const meses = [10, 11, 12];
    const r = montarRelatorio(
      entrada(
        Array.from({ length: 120 }, (_, i) =>
          l(
            `x${i}`,
            `2026-${meses[i % 3]}-${String((i % 27) + 1).padStart(2, "0")}`,
            "DIARIO",
            10 + i,
            { nota: `Compra ${i} ção 😀` },
          ),
        ),
      ),
    );
    const pdf = await gerarPdfDoRelatorio(r, []);
    const inicio = new TextDecoder().decode(new Uint8Array(pdf).slice(0, 5));
    expect(inicio).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(5000);
  });
});
