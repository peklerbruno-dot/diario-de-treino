import { describe, expect, it } from "vitest";
import { casarMembros } from "./juntos";

const m = (id: string, nome: string, pessoaId: string | null = null, saiu = false) => ({ id, nome, pessoaId, saiu });
const ids = (grupos: ReturnType<typeof m>[][]) => casarMembros(grupos).map((p) => p.map((x) => x.id));

describe("casarMembros", () => {
  it("a conta vale mais que o nome", () => {
    expect(ids([[m("a1", "Kiki", "k")], [m("b1", "Patrick", "k")]])).toEqual([["a1", "b1"]]);
  });
  it("sem conta de um lado, ou dos dois, reconhece pelo nome", () => {
    expect(ids([[m("a1", "Lota", "l"), m("a2", "David")], [m("b1", "lota "), m("b2", "Dávid")]])).toEqual([["a1", "b1"], ["a2", "b2"]]);
  });
  it("duas contas diferentes com o mesmo nome são duas pessoas", () => {
    expect(ids([[m("a1", "Ana", "x")], [m("b1", "Ana", "y")]])).toEqual([["a1"], ["b1"]]);
  });
  it("nome repetido no grupo não casa com ninguém", () => {
    expect(ids([[m("a1", "Ana")], [m("b1", "Ana"), m("b2", "Ana")]])).toEqual([["a1"], ["b1"], ["b2"]]);
  });
  it("quem já casou pela conta não casa de novo pelo nome", () => {
    expect(ids([[m("a1", "Ana", "x")], [m("b1", "Ana"), m("b2", "Aninha", "x")]])).toEqual([["a1", "b2"], ["b1"]]);
  });
  it("quem saiu só é reconhecido pela conta", () => {
    expect(ids([[m("a1", "Ana", null, true)], [m("b1", "Ana")]])).toEqual([["a1"], ["b1"]]);
  });
});
