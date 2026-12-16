import { describe, expect, it } from "vitest";
import {
  aindaNaFatura,
  diasSemConferir,
  faturasDebitadas,
  lerConferencia,
  limiteUsado,
  FATURA_AJUSTADA,
  faturaPorDia,
  cicloDaCompra,
  nasceNoCredito,
  idDaSaidaDaFatura,
  escreverCartao,
  faturasDoCartao,
  lerCartao,
  planoDaFatura,
  type Cartao,
  type Fatura,
} from "./fatura";
import type { Lancamento } from "./tipos";

const nubank: Cartao = { fechaDia: 25, venceDia: 5 };

const compra = (
  id: string,
  data: string,
  valorCents: number,
  o: Partial<Lancamento> = {},
): Lancamento => ({
  id,
  data,
  tipo: "DIARIO",
  valorCents,
  credito: true,
  previsto: false,
  criadoEm: `${data}T12:00:00Z`,
  ...o,
});

describe("o cartão guardado", () => {
  it("ida e volta", () => {
    expect(lerCartao(escreverCartao(nubank))).toEqual(nubank);
  });
  it("texto estragado ou dia impossível é cartão não cadastrado", () => {
    expect(lerCartao(undefined)).toBeNull();
    expect(lerCartao("oi")).toBeNull();
    expect(lerCartao('{"fecha":40,"vence":5}')).toBeNull();
  });
});

describe("de qual fatura é a compra", () => {
  it("antes do fechamento: a fatura que fecha neste mês e vence no mês seguinte", () => {
    expect(cicloDaCompra("2026-10-10", nubank)).toEqual({
      id: "2026-10",
      fechamento: "2026-10-25",
      vencimento: "2026-11-05",
    });
  });

  it("no dia do fechamento já é da fatura seguinte", () => {
    expect(cicloDaCompra("2026-10-25", nubank).id).toBe("2026-11");
    expect(cicloDaCompra("2026-10-24", nubank).id).toBe("2026-10");
  });

  it("vencimento depois do fechamento cai no mesmo mês", () => {
    const c = cicloDaCompra("2026-10-03", { fechaDia: 5, venceDia: 12 });
    expect(c).toEqual({
      id: "2026-10",
      fechamento: "2026-10-05",
      vencimento: "2026-10-12",
    });
  });

  it("vira o ano", () => {
    expect(cicloDaCompra("2026-12-28", nubank)).toEqual({
      id: "2027-01",
      fechamento: "2027-01-25",
      vencimento: "2027-02-05",
    });
  });

  it("dia 31 num mês de 30 cai no último dia", () => {
    expect(
      cicloDaCompra("2026-04-10", { fechaDia: 31, venceDia: 10 }).fechamento,
    ).toBe("2026-04-30");
  });
});

describe("as faturas", () => {
  const lista = [
    compra("a", "2026-10-05", 4000),
    compra("b", "2026-10-20", 5000),
    compra("c", "2026-10-26", 3000), // já é da próxima
    compra("d", "2026-10-06", 9999, { credito: false }), // débito
    compra("e", "2026-10-07", 800, { apagadoEm: "2026-10-08T00:00:00Z" }),
    compra("f", "2026-10-07", 700, { previsto: true }),
  ];

  it("soma só compra no crédito, viva e confirmada, por fatura", () => {
    const f = faturasDoCartao(lista, nubank, "2026-10-21");
    expect(f.map((x) => [x.id, x.totalCents])).toEqual([
      ["2026-11", 3000],
      ["2026-10", 9000],
    ]);
  });

  it("aberta até o fechamento, fechada depois", () => {
    expect(
      faturasDoCartao(lista, nubank, "2026-10-21").find(
        (x) => x.id === "2026-10",
      )?.estado,
    ).toBe("aberta");
    expect(
      faturasDoCartao(lista, nubank, "2026-10-26").find(
        (x) => x.id === "2026-10",
      )?.estado,
    ).toBe("fechada");
  });

  it("paga quando a saída da fatura foi confirmada", () => {
    const paga = {
      id: "fatura-2026-10",
      data: "2026-11-05",
      tipo: "SAIDA",
      valorCents: 9000,
      previsto: false,
    } as Lancamento;
    expect(
      faturasDoCartao([...lista, paga], nubank, "2026-11-06").find(
        (x) => x.id === "2026-10",
      )?.estado,
    ).toBe("paga");
  });
});

describe("cada pessoa tem o seu id de fatura", () => {
  it("o dono mantém o formato antigo; os outros levam o id no meio", () => {
    expect(idDaSaidaDaFatura("2026-12")).toBe("fatura-2026-12");
    expect(idDaSaidaDaFatura("2026-12", "dono")).toBe("fatura-2026-12");
    expect(idDaSaidaDaFatura("2026-12", "u1")).toBe("fatura-u1-2026-12");
  });

  it("o plano de um convidado não mexe na fatura do dono", () => {
    const compras = [compra("a", "2026-10-05", 4000)];
    const doDono = planoDaFatura(
      compras,
      nubank,
      "2026-10-21T12:00:00Z",
      "dono",
    ).salvar[0];
    const doConvidado = planoDaFatura(
      [...compras, doDono],
      nubank,
      "2026-10-21T12:00:00Z",
      "u1",
    );
    expect(doConvidado.salvar[0].id).toBe("fatura-u1-2026-10");
    expect(doConvidado.apagar).toEqual([]);
  });
});

describe("a saída prevista da fatura", () => {
  const agora = "2026-10-21T12:00:00Z";
  const compras = [
    compra("a", "2026-10-05", 4000),
    compra("b", "2026-10-20", 5000),
  ];

  it("nasce no vencimento com o total", () => {
    const { salvar, apagar } = planoDaFatura(compras, nubank, agora);
    expect(apagar).toEqual([]);
    expect(salvar).toHaveLength(1);
    expect(salvar[0]).toMatchObject({
      id: "fatura-2026-10",
      data: "2026-11-05",
      tipo: "SAIDA",
      valorCents: 9000,
      previsto: true,
      categoria: "fatura",
    });
  });

  it("acompanha as compras novas", () => {
    const existente = planoDaFatura(compras, nubank, agora).salvar[0];
    const mais = [...compras, compra("c", "2026-10-22", 1000), existente];
    expect(planoDaFatura(mais, nubank, agora).salvar[0].valorCents).toBe(
      10_000,
    );
  });

  it("não mexe se já está certa", () => {
    const existente = planoDaFatura(compras, nubank, agora).salvar[0];
    expect(
      planoDaFatura([...compras, existente], nubank, agora).salvar,
    ).toEqual([]);
  });

  it("não recria a que foi apagada nem mexe na que já foi paga", () => {
    const base = planoDaFatura(compras, nubank, agora).salvar[0];
    const apagada = { ...base, apagadoEm: "2026-10-22T00:00:00Z" };
    const paga = { ...base, previsto: false, valorCents: 8800 };
    expect(planoDaFatura([...compras, apagada], nubank, agora).salvar).toEqual(
      [],
    );
    expect(planoDaFatura([...compras, paga], nubank, agora).salvar).toEqual([]);
  });

  it("a que o app apagou por ficar vazia volta quando houver compra de novo", () => {
    const base = planoDaFatura(compras, nubank, agora).salvar[0];
    const vazia = {
      ...base,
      apagadoEm: "2026-10-22T00:00:00Z",
      fixoId: "fatura-vazia",
    };
    const { salvar } = planoDaFatura([...compras, vazia], nubank, agora);
    expect(salvar).toHaveLength(1);
    expect(salvar[0]).toMatchObject({
      id: "fatura-2026-10",
      valorCents: 9000,
      apagadoEm: null,
      previsto: true,
    });
  });

  it("fatura que ficou sem compra perde a previsão", () => {
    const existente = planoDaFatura(compras, nubank, agora).salvar[0];
    const semCompras = compras.map((c) => ({
      ...c,
      apagadoEm: "2026-10-22T00:00:00Z",
    }));
    expect(
      planoDaFatura([...semCompras, existente], nubank, agora).apagar,
    ).toEqual(["fatura-2026-10"]);
  });
});

describe("aindaNaFatura e nasceNoCredito", () => {
  const f = (
    vencimento: string,
    totalCents: number,
    estado: "aberta" | "fechada" | "paga",
  ) => ({ vencimento, totalCents, estado, compras: [] }) as unknown as Fatura;

  it("soma só o que ainda vai sair depois da data", () => {
    const faturas = [
      f("2026-12-05", 10000, "fechada"), // vence hoje: já está no saldo
      f("2027-01-05", 25000, "aberta"),
      f("2026-11-05", 99900, "paga"),
    ];
    expect(aindaNaFatura(faturas, "2026-12-05")).toBe(25000);
    expect(aindaNaFatura(faturas, "2026-11-30")).toBe(35000);
    expect(aindaNaFatura(faturas, "2027-01-31")).toBe(0);
  });

  it("o crédito só é o padrão com cartão cadastrado", () => {
    expect(nasceNoCredito(undefined, false)).toBe(false);
    expect(nasceNoCredito("credito", false)).toBe(false);
    expect(nasceNoCredito(undefined, true)).toBe(true);
    expect(nasceNoCredito("debito", true)).toBe(false);
  });
});

describe("faturaPorDia", () => {
  const cartao: Cartao = { fechaDia: 25, venceDia: 5 };
  const compra = (id: string, data: string, valorCents: number): Lancamento =>
    ({
      id,
      data,
      tipo: "DIARIO",
      valorCents,
      credito: true,
      previsto: false,
      apagadoEm: null,
    }) as unknown as Lancamento;

  it("a fatura cresce a cada compra e o livre cai junto", () => {
    const datas = ["2026-12-01", "2026-12-02", "2026-12-03"];
    const saldos = [10000, 10000, 10000];
    const r = faturaPorDia(
      datas,
      saldos,
      [compra("a", "2026-12-02", 3000), compra("b", "2026-12-03", 500)],
      cartao,
    );
    expect(r.map((d) => d.faturaCents)).toEqual([0, 3000, 3500]);
    expect(r.map((d) => d.livreCents)).toEqual([10000, 7000, 6500]);
  });

  it("pagar no vencimento zera a fatura e não muda o livre", () => {
    // Compra de 20/11 vai para a fatura que vence em 05/12, com a saída prevista.
    const prevista = {
      id: "fatura-2026-11",
      data: "2026-12-05",
      apagadoEm: null,
      previsto: true,
    } as unknown as Lancamento;
    const lancs = [compra("a", "2026-11-20", 3000), prevista];
    const datas = ["2026-12-04", "2026-12-05"];
    // Na conta, os 3000 saem no dia 5.
    const r = faturaPorDia(datas, [10000, 7000], lancs, cartao);
    expect(r[0]).toEqual({ faturaCents: 3000, livreCents: 7000 });
    expect(r[1]).toEqual({ faturaCents: 0, livreCents: 7000 });
  });

  it("sem saída viva, a fatura sai no vencimento: nunca fica devida para sempre", () => {
    const lancs = [compra("a", "2026-11-20", 3000)];
    const r = faturaPorDia(
      ["2026-12-04", "2026-12-05", "2027-01-20"],
      [10000, 10000, 10000],
      lancs,
      cartao,
    );
    expect(r.map((d) => d.faturaCents)).toEqual([3000, 0, 0]);
  });

  it("pagar antes do vencimento tira da fatura na data do pagamento", () => {
    const paga = {
      id: "fatura-2026-11",
      data: "2026-12-02",
      apagadoEm: null,
      previsto: false,
    } as unknown as Lancamento;
    const r = faturaPorDia(
      ["2026-12-01", "2026-12-02"],
      [10000, 7000],
      [compra("a", "2026-11-20", 3000), paga],
      cartao,
    );
    expect(r.map((d) => d.faturaCents)).toEqual([3000, 0]);
  });

  it("uma parcela futura só pesa no dia em que cai", () => {
    const lancs = [
      compra("p1", "2026-12-02", 1000),
      compra("p2", "2027-01-02", 1000),
    ];
    const r = faturaPorDia(
      ["2026-12-02", "2027-01-01", "2027-01-02"],
      [5000, 5000, 5000],
      lancs,
      cartao,
    );
    expect(r.map((d) => d.faturaCents)).toEqual([1000, 1000, 2000]);
  });
});

describe("o que o app não desfaz", () => {
  const cartao: Cartao = { fechaDia: 25, venceDia: 5 };
  const c = (id: string, data: string, valorCents: number): Lancamento =>
    ({
      id,
      data,
      tipo: "DIARIO",
      valorCents,
      credito: true,
      previsto: false,
      apagadoEm: null,
    }) as unknown as Lancamento;

  it("a saída da fatura acertada à mão não é recalculada", () => {
    const acertada = {
      id: "fatura-2026-11",
      data: "2026-12-07",
      tipo: "SAIDA",
      valorCents: 99900,
      previsto: true,
      fixoId: FATURA_AJUSTADA,
      apagadoEm: null,
    } as unknown as Lancamento;
    const plano = planoDaFatura(
      [c("a", "2026-11-20", 3000), acertada],
      cartao,
      "2026-12-01T00:00:00Z",
    );
    expect(plano.salvar).toEqual([]);
  });

  it("a que o app escreveu acompanha as compras", () => {
    const doApp = {
      id: "fatura-2026-11",
      data: "2026-12-05",
      tipo: "SAIDA",
      valorCents: 3000,
      previsto: true,
      fixoId: null,
      apagadoEm: null,
    } as unknown as Lancamento;
    const plano = planoDaFatura(
      [c("a", "2026-11-20", 3000), c("b", "2026-11-21", 500), doApp],
      cartao,
      "2026-12-01T00:00:00Z",
    );
    expect(plano.salvar).toHaveLength(1);
    expect(plano.salvar[0].valorCents).toBe(3500);
  });

  it("uma fatura sem pagamento lançado, muito depois do vencimento, conta como paga", () => {
    const faturas = faturasDoCartao(
      [c("a", "2026-09-20", 3000)],
      cartao,
      "2026-12-12",
    );
    expect(faturas[0].estado).toBe("paga");
    // Recente, ainda está esperando.
    const recente = faturasDoCartao(
      [c("a", "2026-11-20", 3000)],
      cartao,
      "2026-12-12",
    );
    expect(recente[0].estado).toBe("fechada");
  });
});

describe("fatura acertada à mão vale em todo lugar", () => {
  const cartao: Cartao = { fechaDia: 25, venceDia: 5 };
  const c = (id: string, data: string, valorCents: number): Lancamento =>
    ({
      id,
      data,
      tipo: "DIARIO",
      valorCents,
      credito: true,
      previsto: false,
      apagadoEm: null,
    }) as unknown as Lancamento;
  const acertada = {
    id: "fatura-2026-11",
    data: "2026-12-05",
    tipo: "SAIDA",
    valorCents: 105000,
    previsto: true,
    fixoId: FATURA_AJUSTADA,
    apagadoEm: null,
  } as unknown as Lancamento;
  const compras = [c("a", "2026-11-10", 60000), c("b", "2026-11-20", 38000)]; // soma 98.000

  it("o total da fatura é o do banco, não a soma das compras", () => {
    const f = faturasDoCartao([...compras, acertada], cartao, "2026-12-01");
    expect(f[0].totalCents).toBe(105000);
  });

  it("a coluna Fatura e a Sobra descontam o valor do banco", () => {
    const r = faturaPorDia(
      ["2026-11-30", "2026-12-04", "2026-12-05"],
      [200000, 200000, 95000],
      [...compras, acertada],
      cartao,
    );
    expect(r[1].faturaCents).toBe(105000);
    expect(r[1].livreCents).toBe(95000);
    // No vencimento a conta cai os mesmos 105.000 e a sobra não pula.
    expect(r[2].faturaCents).toBe(0);
    expect(r[2].livreCents).toBe(95000);
  });
});

describe("o app não cria previsão para o que já passou", () => {
  const cartao: Cartao = { fechaDia: 25, venceDia: 5 };
  it("fatura vencida sem saída escrita não vira previsto", () => {
    const compra = {
      id: "a",
      data: "2026-10-10",
      tipo: "DIARIO",
      valorCents: 5000,
      credito: true,
      previsto: false,
      apagadoEm: null,
    } as unknown as Lancamento;
    expect(
      planoDaFatura(
        [compra],
        cartao,
        "2026-12-12T00:00:00Z",
        "dono",
        "2026-12-12",
      ).salvar,
    ).toEqual([]);
    // Sem o "hoje", como antes (os testes antigos e o cadastro do cartão).
    expect(
      planoDaFatura([compra], cartao, "2026-12-12T00:00:00Z").salvar,
    ).toHaveLength(1);
  });
});

describe("limite do cartão e conferência", () => {
  it("lê e escreve o limite, e ignora um limite inválido", () => {
    const c = lerCartao(
      escreverCartao({ fechaDia: 5, venceDia: 12, limiteCents: 510000 }),
    );
    expect(c).toEqual({ fechaDia: 5, venceDia: 12, limiteCents: 510000 });
    expect(
      lerCartao(JSON.stringify({ fecha: 5, vence: 12, limite: -3 })),
    ).toEqual({ fechaDia: 5, venceDia: 12 });
    expect(escreverCartao({ fechaDia: 5, venceDia: 12 })).toBe(
      '{"fecha":5,"vence":12}',
    );
  });

  it("o limite usado soma o que ainda não foi pago, parcelas futuras incluídas", () => {
    const f = (estado: "aberta" | "fechada" | "paga", totalCents: number) =>
      ({ estado, totalCents }) as unknown as Fatura;
    expect(
      limiteUsado([
        f("fechada", 1000),
        f("aberta", 500),
        f("paga", 9999),
        f("aberta", 250),
      ]),
    ).toBe(1750);
  });

  it("conta os dias desde a última conferência", () => {
    expect(lerConferencia("2026-12-01")).toBe("2026-12-01");
    expect(lerConferencia("lixo")).toBeNull();
    expect(diasSemConferir("2026-12-01", "2026-12-09")).toBe(8);
    expect(diasSemConferir(null, "2026-12-09")).toBeNull();
  });
});

describe("débito automático", () => {
  it("lê e escreve a opção, e não muda o texto de quem não a usa", () => {
    const c = lerCartao(
      escreverCartao({ fechaDia: 5, venceDia: 12, debitoAutomatico: true }),
    );
    expect(c?.debitoAutomatico).toBe(true);
    expect(escreverCartao({ fechaDia: 5, venceDia: 12 })).toBe(
      '{"fecha":5,"vence":12}',
    );
  });

  it("dá por paga a saída prevista da fatura cujo dia já chegou, e só ela", () => {
    const l = (id: string, data: string, extras: Partial<Lancamento> = {}) =>
      ({
        id,
        data,
        tipo: "SAIDA",
        valorCents: 1000,
        previsto: true,
        apagadoEm: null,
        ...extras,
      }) as unknown as Lancamento;
    const ids = faturasDebitadas(
      [
        l("fatura-2026-11", "2026-12-12"),
        l("fatura-2026-12", "2027-01-12"),
        l("fatura-2026-10", "2026-11-12", { previsto: false }),
        l("aluguel", "2026-12-05"),
        l("fatura-2026-09", "2026-10-12", {
          apagadoEm: "2026-10-01T00:00:00Z",
        }),
      ],
      "2026-12-12",
    );
    expect(ids).toEqual(["fatura-2026-11"]);
  });
});
