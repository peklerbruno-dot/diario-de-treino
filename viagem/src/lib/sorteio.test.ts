import { randomInt } from "node:crypto";
import { describe, expect, it } from "vitest";
import { cifrar, decifrar } from "./cifra";
import { sortear } from "./sorteio";

describe("sortear", () => {
  it("cada um tira uma pessoa, ninguém tira a si mesmo e ninguém sobra", () => {
    for (let n = 3; n <= 12; n++) {
      const ids = Array.from({ length: n }, (_, i) => `m${i}`);
      for (let k = 0; k < 200; k++) {
        const r = sortear(ids, (x) => randomInt(x));
        expect([...r.keys()]).toEqual(ids);
        expect([...r.values()].sort()).toEqual([...ids].sort());
        for (const [de, para] of r) expect(de).not.toBe(para);
      }
    }
  });

  it("todo mundo tem a mesma chance de sair para cada um", () => {
    const conta: Record<string, number> = {};
    for (let k = 0; k < 9000; k++) for (const [de, para] of sortear(["a", "b", "c", "d"], (x) => randomInt(x))) conta[de + para] = (conta[de + para] ?? 0) + 1;
    expect(Object.keys(conta)).toHaveLength(12);
    for (const v of Object.values(conta)) expect(Math.abs(v - 3000)).toBeLessThan(300);
  });

  it("recusa menos de três pessoas ou gente repetida", () => {
    expect(() => sortear(["a", "b"], () => 0)).toThrow();
    expect(() => sortear(["a", "b", "b"], () => 0)).toThrow();
  });
});

describe("cifra", () => {
  it("volta o mesmo texto, não repete e não abre com outro uso", () => {
    const x = cifrar("amigo-oculto", "m1");
    expect(decifrar("amigo-oculto", x)).toBe("m1");
    expect(cifrar("amigo-oculto", "m1")).not.toBe(x);
    expect(decifrar("configuracao", x)).toBeNull();
  });
});
