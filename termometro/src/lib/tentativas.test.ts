import { beforeEach, describe, expect, it } from "vitest";
import {
  _paraTestes,
  anotarErro,
  esquecer,
  origemDe,
  podeTentar,
} from "./tentativas";

describe("freio de tentativas do código de acesso", () => {
  beforeEach(() => _paraTestes.limpar());

  it("deixa errar até o limite e então recusa", () => {
    for (let i = 0; i < _paraTestes.LIMITE; i++) {
      expect(podeTentar("1.2.3.4", 1000)).toBe(true);
      anotarErro("1.2.3.4", 1000);
    }
    expect(podeTentar("1.2.3.4", 1000)).toBe(false);
    // Outra origem não é afetada.
    expect(podeTentar("5.6.7.8", 1000)).toBe(true);
  });

  it("libera depois da janela, e acertar zera", () => {
    for (let i = 0; i < _paraTestes.LIMITE; i++) anotarErro("a", 0);
    expect(podeTentar("a", _paraTestes.JANELA_MS + 1)).toBe(true);
    for (let i = 0; i < _paraTestes.LIMITE; i++) anotarErro("b", 0);
    esquecer("b");
    expect(podeTentar("b", 1)).toBe(true);
  });

  it("lê a origem do x-forwarded-for", () => {
    expect(
      origemDe(new Headers({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" })),
    ).toBe("9.9.9.9");
    expect(origemDe(new Headers())).toBe("desconhecida");
  });
});
