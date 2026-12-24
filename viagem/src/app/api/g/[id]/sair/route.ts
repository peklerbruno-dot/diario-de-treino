import { revalidatePath } from "next/cache";
import { bd } from "@/lib/bd";
import { pessoaAtual } from "@/lib/auth";
import { contasDoGrupo } from "@/lib/grupos";

/** Sair do grupo, em JSON. Como na tela: só sai quem está quite. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pessoa = await pessoaAtual();
  if (!pessoa) return Response.json({ erro: "Entre de novo no app." }, { status: 401 });
  const eu = await bd.membro.findFirst({ where: { grupoId: id, pessoaId: pessoa.id, saiuEm: null }, include: { grupo: true } });
  if (!eu) return Response.json({ ok: true });
  const c = await contasDoGrupo(id, eu.grupo.simplificar);
  const meu = c.saldos.find((s) => s.membroId === eu.id);
  if (meu && Math.abs(meu.liquido) > 0) return Response.json({ erro: "Você ainda tem saldo aberto nesse grupo." }, { status: 409 });
  await bd.membro.update({ where: { id: eu.id }, data: { saiuEm: new Date(), admin: false } });
  revalidatePath(`/g/${id}`, "layout");
  return Response.json({ ok: true });
}
