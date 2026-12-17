import { bd } from "@/lib/bd";
import { hoje } from "@/lib/datas";
import { gravarDespesa } from "@/lib/despesas";
import { ehFrequencia, vencidas } from "@/lib/recorrencia";

/**
 * O cron do dia (vercel.json): lança as despesas recorrentes que venceram —
 * aluguel, internet, assinatura. Quem chama é a Vercel, com
 * `Authorization: Bearer <CRON_SECRET>`.
 */
export const maxDuration = 60;

export async function GET(pedido: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || pedido.headers.get("authorization") !== `Bearer ${segredo}`) {
    return new Response("Não autorizado", { status: 401 });
  }
  const dia = hoje();
  const devidas = await bd.recorrencia.findMany({ where: { ativa: true, proxima: { lte: dia } }, include: { grupo: true } });
  let lancadas = 0;
  const erros: string[] = [];
  for (const r of devidas) {
    if (!ehFrequencia(r.frequencia) || r.grupo.arquivadoEm) continue;
    const campos = (r.campos ?? {}) as Record<string, string>;
    const ancora = campos.ancora;
    const n = Number(campos.n) || 1;
    if (!ancora) continue;
    const { datas, proximoN, proxima } = vencidas(ancora, r.frequencia, n, dia);
    for (const data of datas) {
      const res = await gravarDespesa(
        { grupoId: r.grupoId, grupoNome: r.grupo.nome, euId: null, moedaBase: r.grupo.moedaBase, cambios: r.grupo.cambios },
        (nome) => (nome === "data" ? data : nome === "idCliente" || nome === "despesaId" || nome === "repetir" ? "" : (campos[nome] ?? "")),
        { recorrenciaId: r.id },
      );
      if ("erro" in res) erros.push(`${r.descricao}: ${res.erro}`);
      else lancadas++;
    }
    await bd.recorrencia.update({
      where: { id: r.id },
      data: { proxima, campos: { ...campos, n: String(proximoN) } },
    });
  }
  return Response.json({ dia, lancadas, erros });
}
