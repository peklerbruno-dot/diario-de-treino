import { bd } from "@/lib/bd";
import { pessoaAtual } from "@/lib/auth";
import { contasDoGrupo } from "@/lib/grupos";
import { escreverCsv } from "@/lib/planilha";
import { infoCategoriaDeDespesa } from "@/lib/contas";

/**
 * A planilha do grupo: uma linha por despesa e por acerto, com o efeito em cada
 * pessoa (positivo = emprestou, negativo = deve) — o mesmo desenho do export do
 * Splitwise, mas em português, com `;` e vírgula decimal. A última linha é o
 * saldo de cada um.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pessoa = await pessoaAtual();
  if (!pessoa) return new Response("Entre no app primeiro.", { status: 401 });
  const eu = await bd.membro.findFirst({ where: { grupoId: id, pessoaId: pessoa.id, saiuEm: null }, include: { grupo: true } });
  if (!eu) return new Response("Não encontrado.", { status: 404 });

  const c = await contasDoGrupo(id, eu.grupo.simplificar);
  const pessoas = c.membros.filter((m) => !m.saiu || c.saldos.find((s) => s.membroId === m.id)?.liquido);
  const base = eu.grupo.moedaBase;
  const linhas: (string | number)[][] = [["Data", "Descrição", "Categoria", "Valor", "Moeda", `Valor (${base})`, ...pessoas.map((p) => p.nome)]];
  const eventos = [
    ...c.despesas.map((d) => ({
      data: d.data,
      linha: [d.data, d.descricao, infoCategoriaDeDespesa(d.categoria).nome, d.valor, d.moeda, d.naBase, ...pessoas.map((p) => d.efeitos[p.id] ?? 0)],
    })),
    ...c.pagamentos.map((p) => ({
      data: p.data,
      linha: [p.data, "Acerto", "Pagamento", p.valor, base, p.valor, ...pessoas.map((x) => (x.id === p.deId ? p.valor : x.id === p.paraId ? -p.valor : 0))],
    })),
  ].sort((a, b) => a.data.localeCompare(b.data));
  linhas.push(...eventos.map((e) => e.linha));
  linhas.push(["", "Saldo", "", "", base, "", ...pessoas.map((p) => c.saldos.find((s) => s.membroId === p.id)?.liquido ?? 0)]);

  const nome = eu.grupo.nome.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").toLowerCase();
  return new Response(escreverCsv(linhas), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="racha-${nome}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
