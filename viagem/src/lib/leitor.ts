import "server-only";
import { ApiError, GoogleGenAI, Type, type Part } from "@google/genai";
import { chaveDoGemini } from "./configuracao";
import { CATEGORIAS_DE_DESPESA } from "./contas";

/**
 * A leitura do recibo: a foto da conta entra, e sai o que preenche a despesa
 * (estabelecimento, total, moeda, data, categoria).
 *
 * Quem lê é o Gemini, porque tem plano gratuito, lê imagem e devolve JSON no
 * formato pedido. A chave vem de `GEMINI_API_KEY` ou da tela Conta, onde o
 * dono do app a cola (ver src/lib/configuracao.ts).
 */

const MODELO = process.env.GEMINI_MODELO || "gemini-flash-latest";

const clientes = new Map<string, GoogleGenAI>();
async function ia(): Promise<GoogleGenAI | null> {
  const chave = await chaveDoGemini();
  if (!chave) return null;
  let c = clientes.get(chave);
  if (!c) clientes.set(chave, (c = new GoogleGenAI({ apiKey: chave })));
  return c;
}
export const temGemini = async () => Boolean(await chaveDoGemini());

export class ErroDeLeitura extends Error {}

async function gerarJson(partes: Part[], instrucoes: string, esquema: object): Promise<unknown> {
  const cliente = await ia();
  if (!cliente) {
    throw new ErroDeLeitura("A leitura de recibo está desligada. O dono do app liga em Conta → Leitura de recibo (é grátis).");
  }
  try {
    const r = await cliente.models.generateContent({
      model: MODELO,
      contents: [{ role: "user", parts: partes }],
      config: { systemInstruction: instrucoes, responseMimeType: "application/json", responseSchema: esquema, temperature: 0.1 },
    });
    return JSON.parse((r.text ?? "").replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch (e) {
    if (e instanceof ApiError && e.status === 429) throw new ErroDeLeitura("A cota gratuita do Gemini acabou por agora. Tente daqui a pouco.");
    if (e instanceof SyntaxError) throw new ErroDeLeitura("A leitura voltou num formato estranho. Tente de novo.");
    console.error("[leitor]", e);
    throw new ErroDeLeitura("Não consegui ler agora. Tente de novo em instantes.");
  }
}

export type Recibo = { descricao: string; valor: number; moeda: string; data: string; categoria: string };

/** Foto de uma conta, nota ou comprovante → o que preenche a despesa. `valor` em centavos. */
export async function lerRecibo(imagem: Part, hoje: string): Promise<Recibo> {
  const j = (await gerarJson(
    [imagem],
    `Você lê a foto de uma conta, nota fiscal, recibo ou comprovante de pagamento de uma viagem (em qualquer país).
Devolva:
- descricao: o nome do estabelecimento, ou o que foi comprado, curto (ex.: "Contramar", "Uber aeroporto", "Oxxo").
- total: o TOTAL efetivamente pago, incluindo gorjeta (propina) se estiver somada. Número com ponto decimal.
- moeda: código ISO (MXN, BRL, USD, EUR). Use o país do recibo para decidir o que "$" significa (no Brasil "R$" é BRL; no México "$" é MXN; nos EUA, USD).
- data: AAAA-MM-DD, se aparecer; senão "${hoje}".
- categoria: a que melhor descreve o gasto, entre ${CATEGORIAS_DE_DESPESA.map((c) => c.valor).join(", ")}.`,
    {
      type: Type.OBJECT,
      properties: {
        descricao: { type: Type.STRING },
        total: { type: Type.NUMBER },
        moeda: { type: Type.STRING },
        data: { type: Type.STRING },
        categoria: { type: Type.STRING, enum: CATEGORIAS_DE_DESPESA.map((c) => c.valor) },
      },
      required: ["descricao", "total", "moeda", "data", "categoria"],
    },
  )) as Record<string, unknown>;
  const total = Number(j.total);
  if (!(total > 0)) throw new ErroDeLeitura("Não achei o valor total nessa foto. Tente uma foto mais de perto, com o total aparecendo.");
  const moeda = String(j.moeda ?? "").toUpperCase();
  return {
    descricao: String(j.descricao ?? "").trim().slice(0, 140),
    valor: Math.round(total * 100),
    moeda: ["MXN", "BRL", "USD", "EUR"].includes(moeda) ? moeda : "BRL",
    data: /^\d{4}-\d{2}-\d{2}$/.test(String(j.data)) ? String(j.data) : hoje,
    categoria: String(j.categoria ?? "outro"),
  };
}

