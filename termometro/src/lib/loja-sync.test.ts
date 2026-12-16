import { afterEach, describe, expect, it, vi } from "vitest";
import { loja } from "./loja";
import type { Lancamento } from "./tipos";

// Valores inventados. O "servidor" é um fetch falso.
const linha = (id: string, extras: Partial<Lancamento> = {}): Lancamento => ({
  id,
  data: "2026-12-10",
  tipo: "SAIDA",
  valorCents: 10000,
  nota: null,
  categoria: null,
  previsto: false,
  rendaPropria: false,
  investimento: false,
  apartamento: false,
  credito: false,
  fixoId: null,
  criadoEm: "2026-12-01T00:00:00.000Z",
  atualizadoEm: "2026-12-10T00:00:00.000Z",
  apagadoEm: null,
  ...extras,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const publicar = (parcial: object) => (loja as any).publicar(parcial, false);

function servidorDevolve(lancamentos: Lancamento[]) {
  const corpo = {
    ate: "2026-12-10T12:00:00.000Z",
    lancamentos,
    fixos: [],
    ajustes: [],
    recusados: [],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(corpo), { status: 200 })),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("sincronização: quem vale", () => {
  it("linha sem mudança pendente fica com a versão do servidor, mesmo com o relógio daqui adiantado", async () => {
    // Este aparelho tem o relógio no futuro: a versão dele parece "mais nova".
    publicar({
      lancamentos: {
        x: linha("x", {
          valorCents: 10000,
          atualizadoEm: "2099-01-01T00:00:00.000Z",
        }),
      },
      pendentes: [],
    });
    // Outro aparelho mudou o valor; o servidor manda a versão dele.
    servidorDevolve([
      linha("x", {
        valorCents: 25000,
        atualizadoEm: "2026-12-10T11:00:00.000Z",
      }),
    ]);
    await loja.sincronizar();
    expect(loja.instantaneo().lancamentos.x.valorCents).toBe(25000);
  });

  it("mudança pendente mais nova que a do servidor fica, e continua na fila", async () => {
    publicar({
      lancamentos: {
        y: linha("y", {
          valorCents: 30000,
          atualizadoEm: "2026-12-10T12:30:00.000Z",
        }),
      },
      pendentes: ["l:y"],
    });
    // Este fetch não "recebe" a linha y (o envio vai, mas a fila só sai se o relógio bater).
    servidorDevolve([
      linha("y", {
        valorCents: 20000,
        atualizadoEm: "2026-12-10T11:00:00.000Z",
      }),
    ]);
    // Mexe de novo durante o envio, para ela continuar pendente.
    const promessa = loja.sincronizar();
    publicar({
      lancamentos: {
        ...loja.instantaneo().lancamentos,
        y: linha("y", {
          valorCents: 31000,
          atualizadoEm: "2026-12-10T12:31:00.000Z",
        }),
      },
    });
    await promessa;
    expect(loja.instantaneo().lancamentos.y.valorCents).toBe(31000);
    expect(loja.instantaneo().pendentes).toContain("l:y");
  });

  it("mudança pendente mais velha que a do servidor perde e sai da fila", async () => {
    publicar({
      lancamentos: {
        z: linha("z", {
          valorCents: 30000,
          atualizadoEm: "2026-12-10T09:00:00.000Z",
        }),
      },
      pendentes: ["l:z"],
    });
    servidorDevolve([
      linha("z", {
        valorCents: 45000,
        atualizadoEm: "2026-12-10T11:00:00.000Z",
      }),
    ]);
    const promessa = loja.sincronizar();
    // Mexida no meio do caminho, mas ainda mais velha que a do servidor.
    publicar({
      lancamentos: {
        ...loja.instantaneo().lancamentos,
        z: linha("z", {
          valorCents: 30500,
          atualizadoEm: "2026-12-10T09:30:00.000Z",
        }),
      },
    });
    await promessa;
    expect(loja.instantaneo().lancamentos.z.valorCents).toBe(45000);
    expect(loja.instantaneo().pendentes).not.toContain("l:z");
  });
});

describe("linha apagada em outro aparelho não volta", () => {
  it("confirmar um previsto que já foi apagado não o traz de volta", () => {
    publicar({
      lancamentos: {
        p: linha("p", {
          previsto: true,
          apagadoEm: "2026-12-10T10:00:00.000Z",
        }),
      },
      pendentes: [],
    });
    loja.confirmarLancamento("p");
    const p = loja.instantaneo().lancamentos.p;
    expect(p.apagadoEm).not.toBeNull();
    expect(p.previsto).toBe(true);
  });
});
