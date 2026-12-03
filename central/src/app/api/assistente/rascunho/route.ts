import { z } from "zod";
import { assistenteAutorizado, naoAutorizado } from "@/lib/assistente";
import { gravarRascunho } from "@/lib/rascunho";

export const dynamic = "force-dynamic";

const Corpo = z.object({ conversaId: z.string().min(1), texto: z.string().trim().min(1).max(20000) });

/**
 * POST {conversaId, texto} — deixa a resposta como rascunho no Gmail, dentro
 * da conversa e na conta certa. Não envia: quem envia é o Bruno.
 */
export async function POST(req: Request) {
  if (!(await assistenteAutorizado(req))) return naoAutorizado();
  const corpo = Corpo.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return Response.json({ erro: corpo.error.message }, { status: 400 });
  try {
    const link = await gravarRascunho(corpo.data.conversaId, corpo.data.texto, "Escrito pelo assistente");
    return Response.json({ ok: true, link });
  } catch (e) {
    return Response.json({ erro: (e as Error).message }, { status: 422 });
  }
}
