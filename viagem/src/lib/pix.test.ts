import { describe, expect, it } from "vitest";
import { codigoPix, crc16, normalizarChave } from "./pix";

describe("Pix copia e cola", () => {
  it("bate o CRC do exemplo do manual do Banco Central", () => {
    const corpo =
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304";
    expect(crc16(corpo)).toBe("1D3D");
  });
  it("monta o código com valor", () => {
    const c = codigoPix({ chave: "ana@exemplo.com", nome: "Ana Luíza", centavos: 17400 })!;
    expect(c).toContain("0014br.gov.bcb.pix0115ana@exemplo.com");
    expect(c).toContain("5406174.00");
    expect(c).toContain("5909ANA LUIZA");
    expect(c.slice(-4)).toBe(crc16(c.slice(0, -4)));
  });
  it("normaliza as chaves", () => {
    expect(normalizarChave("(11) 98765-4321")).toEqual({ chave: "+5511987654321", tipo: "telefone" });
    expect(normalizarChave("529.982.247-25")).toEqual({ chave: "52998224725", tipo: "cpf" });
    expect(normalizarChave("11987654321")?.tipo).toBe("telefone");
    expect(normalizarChave("abc")).toBeNull();
  });
});
