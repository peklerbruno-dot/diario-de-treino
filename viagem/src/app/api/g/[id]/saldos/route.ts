import { bd } from "@/lib/bd";
import { pessoaAtual } from "@/lib/auth";
import { contaDoGrupo, contasDoGrupo } from "@/lib/grupos";

/** Membros, saldos e quem paga quem, em JSON — o que a tela de Saldos mostra. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pessoa = await pessoaAtual();
  if (!pessoa) return Response.json({ erro: "Entre de novo no app." }, { status: 401 });
  const eu = await bd.membro.findFirst({ where: { grupoId: id, pessoaId: pessoa.id, saiuEm: null }, include: { grupo: true } });
  if (!eu) return Response.json({ erro: "Você não está nesse grupo." }, { status: 403 });
  const c = await contasDoGrupo(id, eu.grupo.simplificar);
  const conta = await contaDoGrupo(eu.grupo);
  return Response.json({
    grupo: { id, nome: eu.grupo.nome, moeda: eu.grupo.moedaBase, simplificar: eu.grupo.simplificar },
    eu: eu.id,
    membros: c.membros.map((m) => ({ id: m.id, nome: m.nome, temConta: Boolean(m.pessoaId) })),
    saldos: c.saldos,
    transferencias: c.transferencias,
    /** Com os grupos que somam com este, se houver. */
    somado: conta.junta
      ? { grupos: conta.grupos, membros: conta.membros.map((m) => ({ id: m.id, nome: m.nome })), saldos: conta.saldos, transferencias: conta.transferencias }
      : null,
  });
}
