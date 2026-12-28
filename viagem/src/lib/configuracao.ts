import "server-only";
import { bd } from "./bd";
import { cifrar, decifrar } from "./cifra";

/**
 * O ajuste do app inteiro que o dono muda pela tela, sem mexer na Vercel: o
 * cliente OAuth do Google (entrar com o Google). Fica no banco cifrado com
 * AES-GCM sobre o `AUTH_SECRET`, para que um backup do banco sozinho não o
 * entregue. Variável de ambiente, quando
 * existe, tem precedência.
 */

/**
 * Sem cache de propósito: o Next empacota as ações e as páginas em pedaços
 * separados, e um cache no módulo deixaria a tela de entrada sem ver, por um
 * minuto, o que o dono acabou de salvar. É uma consulta pequena por pedido.
 */
async function ler(chave: string): Promise<string | null> {
  const linha = await bd.configuracao.findUnique({ where: { chave } });
  return linha ? decifrar("configuracao", linha.valor) : null;
}

async function gravar(chave: string, valor: string | null): Promise<void> {
  if (valor) {
    const v = cifrar("configuracao", valor);
    await bd.configuracao.upsert({ where: { chave }, create: { chave, valor: v }, update: { valor: v } });
  } else {
    await bd.configuracao.deleteMany({ where: { chave } });
  }
}

// --- Google (entrar com o Google) -------------------------------------------

export type ClienteGoogle = { id: string; segredo: string };

export async function clienteDoGoogle(): Promise<ClienteGoogle | null> {
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    return { id: process.env.GOOGLE_CLIENT_ID, segredo: process.env.GOOGLE_CLIENT_SECRET };
  }
  const bruto = await ler("google_oauth");
  if (!bruto) return null;
  try {
    const j = JSON.parse(bruto) as ClienteGoogle;
    return j.id && j.segredo ? j : null;
  } catch {
    return null;
  }
}
export const guardarClienteDoGoogle = (c: ClienteGoogle | null) => gravar("google_oauth", c ? JSON.stringify(c) : null);
export const googleVemDaVercel = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
