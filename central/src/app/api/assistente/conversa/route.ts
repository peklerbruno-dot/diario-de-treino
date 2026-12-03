import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assistenteAutorizado, marcarNaoEComigo, naoAutorizado } from "@/lib/assistente";
import { bd } from "@/lib/bd";
import { IDS_DE_CATEGORIA } from "@/lib/categorias";

export const dynamic = "force-dynamic";

const Corpo = z.object({
  conversaId: z.string().min(1),
  categoria: z.enum(IDS_DE_CATEGORIA).optional(),
  proximaAcao: z.string().max(300).optional(),
  resumo: z.string().max(400).optional(),
  prazo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  /** Desfaz um engano do próprio assistente: a conversa não era com o Bruno. */
  naoEComigo: z.boolean().optional(),
});

/**
 * POST {conversaId, categoria?, proximaAcao?, resumo?, prazo?} — corrige o que
 * a triagem automática errou (um pedido que ficou como "informativo", por
 * exemplo). A correção fica: a triagem não a desfaz.
 */
export async function POST(req: Request) {
  if (!(await assistenteAutorizado(req))) return naoAutorizado();
  const corpo = Corpo.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return Response.json({ erro: corpo.error.message }, { status: 400 });
  const { conversaId, categoria, proximaAcao, resumo, prazo, naoEComigo } = corpo.data;
  const c = await bd.conversa.findUnique({ where: { id: conversaId } });
  if (!c) return Response.json({ erro: "Conversa não encontrada." }, { status: 404 });
  if (naoEComigo) {
    await marcarNaoEComigo(conversaId);
    revalidatePath("/", "layout");
    return Response.json({ ok: true });
  }
  await bd.conversa.update({
    where: { id: conversaId },
    data: {
      ...(categoria ? { categoria, corrigida: true, resolvida: false } : {}),
      ...(proximaAcao !== undefined ? { proximaAcao } : {}),
      ...(resumo !== undefined ? { resumo } : {}),
      ...(prazo !== undefined ? { prazo: prazo ? new Date(`${prazo}T00:00:00Z`) : null } : {}),
    },
  });
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
