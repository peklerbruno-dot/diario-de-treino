import { describe, expect, it } from "vitest";
import { lancamentosDaCompra, simularCompra } from "./simulacao";
import type { Lancamento } from "./tipos";

// Tudo inventado.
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
  criadoEm: "2026-12-01T00:00:00.000Z",
  atualizadoEm: "2026-12-01T00:00:00.000Z",
  apagadoEm: null,
  ...extras,
});

const base = {
  lancamentos: [
    l("e", "2026-12-01", "ENTRADA", 5000),
    l("c", "2026-12-08", "DIARIO", 200, { credito: true }),
  ],
  saldosIniciais: { 2026: 0 },
  rateioAptoPercent: 0,
  cartao: { fechaDia: 5, venceDia: 12, limiteCents: 300000 },
  hoje: "2026-12-16",
};

describe("e se eu comprar…?", () => {
  it("parcela uma por mês a partir de hoje, no crédito", () => {
    const linhas = lancamentosDaCompra(
      { totalCents: 60000, vezes: 3, credito: true },
      "2026-12-16",
    );
    expect(linhas.map((x) => x.data)).toEqual([
      "2026-12-16",
      "2027-01-16",
      "2027-02-16",
    ]);
    expect(linhas.every((x) => x.valorCents === 20000 && x.credito)).toBe(true);
  });

  it("no crédito em 3x: a sobra do mês cai só a parcela deste mês, e três faturas mudam", () => {
    const r = simularCompra(base, {
      totalCents: 60000,
      vezes: 3,
      credito: true,
    });
    // Antes: conta 5.000, fatura em aberto no fim do mês 200 → sobra 4.800.
    expect(r.antes.sobraNoFimCents).toBe(480000);
    expect(r.depois.sobraNoFimCents).toBe(460000);
    expect(r.faturas).toHaveLength(3);
    expect(r.faturas[0]).toEqual({
      vencimento: "2027-01-12",
      antesCents: 20000,
      depoisCents: 40000,
    });
    // O limite livre cai a compra inteira (as parcelas futuras ocupam o limite).
    expect(r.antes.limiteLivreCents).toBe(280000);
    expect(r.depois.limiteLivreCents).toBe(220000);
  });

  it("no débito/Pix: sai da conta hoje, nenhuma fatura muda", () => {
    const r = simularCompra(base, {
      totalCents: 30000,
      vezes: 6,
      credito: false,
    });
    expect(r.depois.sobraNoFimCents).toBe(r.antes.sobraNoFimCents - 30000);
    expect(r.faturas).toEqual([]);
    expect(r.parcelaCents).toBe(30000);
  });

  it("diz quando o mês vira vermelho", () => {
    const r = simularCompra(base, {
      totalCents: 900000,
      vezes: 1,
      credito: false,
    });
    expect(r.depois.sobraNoFimCents).toBeLessThan(0);
    expect(r.depois.noVermelho).toBe(true);
  });
});
