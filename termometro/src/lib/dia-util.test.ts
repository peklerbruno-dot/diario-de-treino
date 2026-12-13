import { describe, expect, it } from "vitest";
import {
  diaUtilAnterior,
  ehDiaUtil,
  feriadosNacionais,
  proximoDiaUtil,
} from "./dia-util";

describe("dia útil", () => {
  it("reproduz os vencimentos dos boletos de 2026 (DAS para frente, DARF para trás)", () => {
    // 20/06 sábado, 20/09 domingo, 20/11 feriado (Consciência Negra).
    expect(proximoDiaUtil("2026-06-20")).toBe("2026-06-22");
    expect(diaUtilAnterior("2026-06-20")).toBe("2026-06-19");
    expect(proximoDiaUtil("2026-09-20")).toBe("2026-09-21");
    expect(diaUtilAnterior("2026-09-20")).toBe("2026-09-18");
    expect(proximoDiaUtil("2026-11-20")).toBe("2026-11-23");
    expect(diaUtilAnterior("2026-11-20")).toBe("2026-11-19");
  });

  it("um dia 20 útil fica onde está", () => {
    for (const d of [
      "2026-03-20",
      "2026-04-20",
      "2026-05-20",
      "2026-07-20",
      "2026-08-20",
      "2026-10-20",
    ]) {
      expect(proximoDiaUtil(d)).toBe(d);
      expect(diaUtilAnterior(d)).toBe(d);
    }
  });

  it("conhece a Sexta-feira Santa (Páscoa de 2026 é 5 de abril)", () => {
    expect(feriadosNacionais(2026).has("2026-04-03")).toBe(true);
    expect(ehDiaUtil("2026-04-03")).toBe(false);
    expect(ehDiaUtil("2027-03-26")).toBe(false); // Páscoa de 2027: 28 de março
  });
});
