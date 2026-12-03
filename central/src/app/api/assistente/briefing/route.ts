import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assistenteAutorizado, gravarBriefing, naoAutorizado } from "@/lib/assistente";
import { diaEmSaoPaulo } from "@/lib/datas";

export const dynamic = "force-dynamic";

const Corpo = z.object({
  texto: z.string().trim().min(1).max(2000),
  itens: z.array(z.object({ texto: z.string().trim().min(1).max(400), conversaId: z.string().nullish() })).max(10).default([]),
});

/** POST {texto, itens} — o resumo do dia, que aparece no topo do Hoje. */
export async function POST(req: Request) {
  if (!(await assistenteAutorizado(req))) return naoAutorizado();
  const corpo = Corpo.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return Response.json({ erro: corpo.error.message }, { status: 400 });
  await gravarBriefing({ dia: diaEmSaoPaulo(), ...corpo.data, criadoEm: new Date().toISOString() });
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
