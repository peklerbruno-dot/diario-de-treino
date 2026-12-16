import { describe, expect, it } from "vitest";
import { comoDespesa, escreverCsv, lerCsv, lerSplitwise } from "./planilha";
import { ocorrencia, vencidas } from "./recorrencia";
import { adivinharCategoria, efeitos } from "./contas";
import { haQuanto, mesPorExtenso, somarMeses } from "./datas";

describe("CSV", () => {
  it("lê aspas, vírgulas e quebras dentro do campo", () => {
    expect(lerCsv('a,"b, c","d ""x""\ne"\r\n1,2,3\n')).toEqual([["a", "b, c", 'd "x"\ne'], ["1", "2", "3"]]);
  });
  it("escreve para o Excel em português", () => {
    const s = escreverCsv([["Descrição", "Valor"], ["Jantar; vinho", 12345]]);
    expect(s.startsWith("﻿")).toBe(true);
    expect(s).toContain('"Jantar; vinho";123,45');
  });
});

describe("Splitwise", () => {
  const csv = [
    "Date,Description,Category,Cost,Currency,Ana Souza,Bruno,Caio",
    "2026-12-05,\"Jantar, Contramar\",Dining out,300.00,BRL,200.00,-100.00,-100.00",
    "2026-12-06,Uber,Taxi,30.00,BRL,-10.00,20.00,-10.00",
    "2026-12-07,Payment,Payment,50.00,BRL,-50.00,50.00,0.00",
    "2026-12-08,Pizza,Dining out,10.00,BRL,6.67,-3.33,-3.33",
    "",
    "2026-12-16,Total balance, , ,BRL,146.67,-33.33,-113.33",
  ].join("\n");

  it("lê pessoas, despesas e pagamentos, e ignora o total", () => {
    const r = lerSplitwise(csv);
    expect(r.pessoas).toEqual(["Ana Souza", "Bruno", "Caio"]);
    expect(r.linhas).toHaveLength(4);
    expect(r.linhas[0]).toMatchObject({ descricao: "Jantar, Contramar", categoria: "comida", custo: 30000 });
    expect(r.linhas[1].categoria).toBe("transporte");
    expect(r.linhas[2].ehPagamento).toBe(true);
    expect(r.ignoradas).toBe(1);
  });
  it("acerta o centavo de arredondamento", () => {
    const pizza = lerSplitwise(csv).linhas[3];
    expect(Object.values(pizza.efeitos).reduce((a, b) => a + b, 0)).toBe(0);
  });
  it("vira despesa preservando o efeito de cada um", () => {
    const d = comoDespesa(lerSplitwise(csv).linhas[0]);
    expect(d.total).toBe(20000);
    expect(d.pagadores).toEqual([{ pessoa: "Ana Souza", valor: 20000 }]);
    expect(d.partes).toEqual([{ pessoa: "Bruno", valor: 10000 }, { pessoa: "Caio", valor: 10000 }]);
  });
  it("recusa planilha de outro formato", () => {
    expect(() => lerSplitwise("a,b\n1,2")).toThrow(/Splitwise/);
  });
});

describe("recorrência", () => {
  it("aluguel do dia 31 volta a ser 31", () => {
    expect(ocorrencia("2026-01-31", "mensal", 1)).toBe("2026-02-28");
    expect(ocorrencia("2026-01-31", "mensal", 2)).toBe("2026-03-31");
    expect(ocorrencia("2026-12-15", "mensal", 1)).toBe("2027-01-15");
    expect(ocorrencia("2026-12-15", "semanal", 2)).toBe("2026-12-29");
    expect(ocorrencia("2024-02-29", "anual", 1)).toBe("2025-02-28");
  });
  it("lista o que venceu, com teto", () => {
    expect(vencidas("2026-10-10", "mensal", 1, "2026-12-16")).toEqual({
      datas: ["2026-11-10", "2026-12-10"],
      proximoN: 3,
      proxima: "2027-01-10",
    });
    expect(vencidas("2020-01-01", "semanal", 1, "2026-12-16").datas).toHaveLength(6);
  });
});

describe("categorias e efeitos", () => {
  it("adivinha pela descrição", () => {
    expect(adivinharCategoria("Uber pro aeroporto")).toBe("transporte");
    expect(adivinharCategoria("Conta de luz")).toBe("contas");
    expect(adivinharCategoria("Airbnb Roma Norte")).toBe("hospedagem");
    expect(adivinharCategoria("Barbearia")).toBeNull();
    expect(adivinharCategoria("Cerveja no bar")).toBe("bebida");
  });
  it("efeito = pagou − parte", () => {
    expect(
      efeitos({ valor: 900, cambio: 1, pagadores: [{ membroId: "a", valor: 900 }], partes: [{ membroId: "a", valor: 300 }, { membroId: "b", valor: 600 }] }),
    ).toEqual({ a: 600, b: -600 });
  });
});

describe("datas", () => {
  it("meses e tempo relativo", () => {
    expect(somarMeses("2026-11-30", 3)).toBe("2027-02-28");
    expect(mesPorExtenso("2026-12-05")).toBe("dezembro de 2026");
    const agora = new Date("2026-12-16T12:00:00Z");
    expect(haQuanto(new Date("2026-12-16T11:58:00Z"), agora)).toBe("há 2 min");
    expect(haQuanto(new Date("2026-12-15T10:00:00Z"), agora)).toBe("ontem");
  });
});
