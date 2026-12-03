import { describe, expect, it } from "vitest";
import { proximaOcorrencia } from "./repeticao";

const hoje = "2026-12-03"; // quinta-feira

describe("repetição", () => {
  it("a próxima é depois de hoje, mesmo se a tarefa estava atrasada", () => {
    expect(proximaOcorrencia("diaria", "2026-12-03", hoje)).toBe("2026-12-04");
    expect(proximaOcorrencia("diaria", "2026-11-20", hoje)).toBe("2026-12-04");
    expect(proximaOcorrencia("semanal", "2026-11-26", hoje)).toBe("2026-12-10");
  });
  it("dias úteis pulam o fim de semana", () => {
    expect(proximaOcorrencia("dias-uteis", "2026-12-04", "2026-12-04")).toBe("2026-12-07");
  });
  it("todo mês, no mesmo dia (ou no último, se o mês é mais curto)", () => {
    expect(proximaOcorrencia("mensal", "2026-12-03", hoje)).toBe("2027-01-03");
    expect(proximaOcorrencia("mensal", "2027-01-31", "2027-01-31")).toBe("2027-02-28");
  });
});
