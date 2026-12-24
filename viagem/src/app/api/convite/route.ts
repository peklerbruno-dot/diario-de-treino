import { revalidatePath } from "next/cache";
import { bd } from "@/lib/bd";
import { novoId } from "@/lib/ids";
import { pessoaAtual } from "@/lib/auth";
import { corDoMembro, primeiroNome } from "@/lib/cores";
import { registrar } from "@/lib/atividade";

/**
 * Entrar num grupo pelo convite, em JSON — o mesmo que a tela de convite faz
 * para quem entra como pessoa nova. Serve a quem usa o app sem navegador
 * (o assistente). Precisa de login, como a tela.
 */
export async function POST(pedido: Request) {
  const pessoa = await pessoaAtual();
  if (!pessoa) return Response.json({ erro: "Entre de novo no app." }, { status: 401 });
  const { convite } = ((await pedido.json().catch(() => ({}))) ?? {}) as { convite?: string };
  const grupo = typeof convite === "string" && convite ? await bd.grupo.findUnique({ where: { convite } }) : null;
  if (!grupo) return Response.json({ erro: "Esse convite não vale mais." }, { status: 404 });

  const ja = await bd.membro.findFirst({ where: { grupoId: grupo.id, pessoaId: pessoa.id } });
  if (ja) {
    if (ja.saiuEm) await bd.membro.update({ where: { id: ja.id }, data: { saiuEm: null } });
    return Response.json({ grupoId: grupo.id, membroId: ja.id });
  }
  const membroId = novoId();
  const quantos = await bd.membro.count({ where: { grupoId: grupo.id } });
  await bd.membro.create({ data: { id: membroId, grupoId: grupo.id, nome: pessoa.nome, pessoaId: pessoa.id, cor: corDoMembro(quantos) } });
  await registrar({ grupoId: grupo.id, autorId: membroId, tipo: "entrou", texto: `${primeiroNome(pessoa.nome)} entrou no grupo`, envolvidos: [membroId] });
  revalidatePath(`/g/${grupo.id}`, "layout");
  return Response.json({ grupoId: grupo.id, membroId });
}
