import { bd } from "@/lib/bd";
import { pessoaAtual } from "@/lib/auth";

/** A foto do recibo — só para quem é do grupo. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; did: string }> }) {
  const { id, did } = await params;
  const pessoa = await pessoaAtual();
  if (!pessoa) return new Response("Entre no app primeiro.", { status: 401 });
  const membro = await bd.membro.findFirst({ where: { grupoId: id, pessoaId: pessoa.id, saiuEm: null }, select: { id: true } });
  if (!membro) return new Response("Não encontrado.", { status: 404 });
  const r = await bd.recibo.findFirst({ where: { despesaId: did, despesa: { grupoId: id } } });
  if (!r) return new Response("Não encontrado.", { status: 404 });
  return new Response(new Uint8Array(r.dados), {
    headers: {
      "Content-Type": r.mime,
      // Pode ficar no celular (abre sem internet), mas nunca num cache compartilhado.
      "Cache-Control": "private, max-age=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
