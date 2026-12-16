import { revalidatePath } from "next/cache";
import { bd } from "@/lib/bd";
import { pessoaAtual } from "@/lib/auth";
import { gravarDespesa } from "@/lib/despesas";

/**
 * Por onde a fila do modo sem internet entrega as despesas guardadas no
 * celular. Recebe os mesmos campos do formulário, em JSON, e usa a mesma regra
 * (`gravarDespesa`). O `idCliente` impede duplicar num reenvio.
 */
export async function POST(pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: grupoId } = await params;
  const pessoa = await pessoaAtual();
  if (!pessoa) return Response.json({ erro: "Entre de novo no app." }, { status: 401 });
  const eu = await bd.membro.findFirst({ where: { grupoId, pessoaId: pessoa.id, saiuEm: null }, include: { grupo: true } });
  if (!eu) return Response.json({ erro: "Você não está nesse grupo." }, { status: 403 });

  const campos = (await pedido.json().catch(() => null)) as Record<string, unknown> | null;
  if (!campos || typeof campos !== "object") return Response.json({ erro: "Pedido inválido." }, { status: 400 });

  const r = await gravarDespesa(
    { grupoId, grupoNome: eu.grupo.nome, euId: eu.id, moedaBase: eu.grupo.moedaBase, cambios: eu.grupo.cambios },
    (nome) => (typeof campos[nome] === "string" && nome !== "recibo" ? (campos[nome] as string) : ""),
  );
  if ("erro" in r) return Response.json(r, { status: 422 }); // definitivo: a fila mostra e não insiste
  revalidatePath(`/g/${grupoId}`, "layout");
  return Response.json(r);
}
