import { describe, expect, it } from "vitest";
import {
  APAGADA_PELO_APP_IMPOSTO,
  CONFIG_INICIAL,
  IMPOSTO_AJUSTADO,
  IMPOSTO_DO_APP,
  dasDe,
  faturamentoPrevisto,
  guiasDosImpostos,
  idDaGuia,
  lerConfigDosImpostos,
  escreverConfigDosImpostos,
  planoDosImpostos,
  type ConfigDosImpostos,
} from "./impostos";
import type { Lancamento } from "./tipos";

// Valores inventados só para os testes: nenhum é dado de ninguém.
const config: ConfigDosImpostos = {
  notasFixasCents: [500000, 150000],
  notaVariavelCents: 200000,
  aliquotaPercent: 6,
  darfCents: 15000,
  taxaAnual: { cents: 0, mes: 6, dia: 10 },
};

describe("o DAS é uma porcentagem do faturamento", () => {
  it("calcula a alíquota sobre a base, em centavos inteiros", () => {
    expect(dasDe(1000000, 6)).toBe(60000);
    expect(dasDe(1234567, 6)).toBe(74074); // 740,7402 → 740,74
    expect(dasDe(0, 6)).toBe(0);
  });
});

describe("guias dos próximos meses", () => {
  it("o faturamento previsto é as notas fixas mais a média da que varia", () => {
    expect(faturamentoPrevisto(config)).toBe(850000);
  });

  it("o padrão vazio não cria guia nenhuma", () => {
    const guias = guiasDosImpostos({
      config: CONFIG_INICIAL,
      confirmados: {},
      de: "2026-12-13",
      ate: "2027-12-31",
    });
    expect(guias).toEqual([]);
  });

  it("dezembro de 2026: DAS exato (mês anterior confirmado) e DARF na sexta", () => {
    const guias = guiasDosImpostos({
      config,
      confirmados: { "2026-11": 900000 },
      de: "2026-12-13",
      ate: "2027-01-31",
    });
    const das = guias.find((g) => g.chave === "das-2026-12")!;
    expect(das.vencimento).toBe("2026-12-21"); // dia 20 é domingo
    expect(das.valorCents).toBe(54000);
    expect(das.estimada).toBe(false);
    const darf = guias.find((g) => g.chave === "darf-2026-12")!;
    expect(darf.vencimento).toBe("2026-12-18");
    expect(darf.valorCents).toBe(15000);
    // Janeiro: o faturamento de dezembro ainda não foi confirmado → estimado.
    const jan = guias.find((g) => g.chave === "das-2027-01")!;
    expect(jan.estimada).toBe(true);
    expect(jan.valorCents).toBe(51000);
    expect(jan.vencimento).toBe("2027-01-20");
  });

  it("a taxa anual aparece uma vez por ano, no mês marcado", () => {
    const comTaxa = { ...config, taxaAnual: { cents: 20000, mes: 6, dia: 10 } };
    const guias = guiasDosImpostos({
      config: comTaxa,
      confirmados: {},
      de: "2026-12-13",
      ate: "2027-12-31",
    });
    const tfe = guias.filter((g) => g.tipo === "TFE");
    expect(tfe).toHaveLength(1);
    expect(tfe[0].vencimento).toBe("2027-06-10");
  });

  it("lê e escreve a configuração, e recusa alíquota absurda", () => {
    expect(lerConfigDosImpostos(escreverConfigDosImpostos(config))).toEqual(
      config,
    );
    expect(
      lerConfigDosImpostos(JSON.stringify({ ...config, aliquotaPercent: 0 })),
    ).toBeNull();
    expect(lerConfigDosImpostos(undefined)).toBeNull();
  });
});

describe("o plano das guias previstas", () => {
  const guias = guiasDosImpostos({
    config,
    confirmados: {},
    de: "2026-12-13",
    ate: "2027-01-31",
  });
  const hoje = "2026-12-13";
  const agora = "2026-12-13T12:00:00.000Z";
  const linha = (id: string, extras: Partial<Lancamento>): Lancamento =>
    ({
      id,
      data: "2026-12-21",
      tipo: "SAIDA",
      valorCents: 1,
      nota: "x",
      previsto: true,
      fixoId: IMPOSTO_DO_APP,
      apagadoEm: null,
      ...extras,
    }) as unknown as Lancamento;

  it("escreve todas as guias que ainda vão vencer, em Débito/Pix", () => {
    const { salvar } = planoDosImpostos({ existentes: [], guias, agora, hoje });
    expect(salvar.length).toBe(guias.length);
    expect(
      salvar.every((l) => l.tipo === "SAIDA" && l.previsto && !l.credito),
    ).toBe(true);
  });

  it("respeita guia apagada, paga e acertada à mão", () => {
    const das = idDaGuia("das-2026-12");
    const darf = idDaGuia("darf-2026-12");
    const dasJan = idDaGuia("das-2027-01");
    const { salvar } = planoDosImpostos({
      existentes: [
        linha(das, {
          apagadoEm: "2026-12-10T00:00:00Z",
          fixoId: IMPOSTO_DO_APP,
        }),
        linha(darf, { previsto: false }),
        linha(dasJan, { fixoId: IMPOSTO_AJUSTADO, valorCents: 99999 }),
      ],
      guias,
      agora,
      hoje,
    });
    expect(salvar.some((l) => l.id === das)).toBe(false);
    expect(salvar.some((l) => l.id === darf)).toBe(false);
    expect(salvar.some((l) => l.id === dasJan)).toBe(false);
  });

  it("não escreve guia que já venceu", () => {
    const { salvar } = planoDosImpostos({
      existentes: [],
      guias,
      agora,
      hoje: "2027-01-05",
    });
    expect(salvar.some((l) => l.data < "2027-01-05")).toBe(false);
  });

  it("apaga a guia futura do app que deixou de existir (DARF desligado)", () => {
    const semDarf = guiasDosImpostos({
      config: { ...config, darfCents: 0 },
      confirmados: {},
      de: "2026-12-13",
      ate: "2027-01-31",
    });
    const id = idDaGuia("darf-2026-12");
    const { apagar } = planoDosImpostos({
      existentes: [linha(id, { data: "2026-12-18" })],
      guias: semDarf,
      agora,
      hoje,
    });
    expect(apagar).toEqual([id]);
  });
});

describe("a guia com centavos não é reescrita a cada sincronização", () => {
  it("escrever o plano e rodar de novo não muda nada", () => {
    // Inventado: faturamento com centavos e DARF com centavos.
    const comCentavos: ConfigDosImpostos = { ...config, darfCents: 15050 };
    const guias = guiasDosImpostos({
      config: comCentavos,
      confirmados: { "2026-11": 900050 },
      de: "2026-12-13",
      ate: "2027-01-31",
    });
    const hoje = "2026-12-13";
    const primeiro = planoDosImpostos({
      existentes: [],
      guias,
      agora: "2026-12-13T10:00:00Z",
      hoje,
    });
    expect(primeiro.salvar.every((l) => l.valorCents % 100 === 0)).toBe(true);
    const segundo = planoDosImpostos({
      existentes: primeiro.salvar,
      guias,
      agora: "2026-12-13T11:00:00Z",
      hoje,
    });
    expect(segundo.salvar).toEqual([]);
  });
});

describe("depois de Recomeçar do zero, as guias voltam", () => {
  it("guia apagada pelo app (e não pela pessoa) é escrita de novo", () => {
    const guias = guiasDosImpostos({
      config,
      confirmados: {},
      de: "2026-12-13",
      ate: "2026-12-31",
    });
    const id = idDaGuia("das-2026-12");
    const { salvar } = planoDosImpostos({
      existentes: [
        {
          id,
          data: "2026-12-21",
          tipo: "SAIDA",
          valorCents: 51000,
          previsto: true,
          fixoId: APAGADA_PELO_APP_IMPOSTO,
          apagadoEm: "2026-12-13T09:00:00Z",
        } as unknown as Lancamento,
      ],
      guias,
      agora: "2026-12-13T10:00:00Z",
      hoje: "2026-12-13",
    });
    expect(salvar.some((l) => l.id === id)).toBe(true);
  });
});
