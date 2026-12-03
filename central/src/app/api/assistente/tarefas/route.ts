import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assistenteAutorizado, naoAutorizado } from "@/lib/assistente";
import { bd } from "@/lib/bd";

export const dynamic = "force-dynamic";

const Corpo = z.object({
  tarefas: z
    .array(
      z.object({
        titulo: z.string().trim().min(1).max(300),
        prazo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
        nota: z.string().max(4000).nullish(),
        conversaId: z.string().nullish(),
      }),
    )
    .max(20),
});

/**
 * POST {tarefas: [{titulo, prazo?, nota?, conversaId?}]} — põe tarefas no
 * Hoje. Uma tarefa aberta com o mesmo título, ou da mesma conversa, não é
 * criada de novo (o assistente pode rodar várias vezes por dia).
 */
export async function POST(req: Request) {
  if (!(await assistenteAutorizado(req))) return naoAutorizado();
  const corpo = Corpo.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return Response.json({ erro: corpo.error.message }, { status: 400 });

  const abertas = await bd.tarefa.findMany({ where: { feitaEm: null } });
  const criadas: string[] = [];
  const repetidas: string[] = [];
  for (const t of corpo.data.tarefas) {
    const igual = abertas.find(
      (a) => a.titulo.toLowerCase() === t.titulo.toLowerCase() || (t.conversaId && a.conversaId === t.conversaId),
    );
    if (igual) {
      repetidas.push(igual.titulo);
      continue;
    }
    const nova = await bd.tarefa.create({
      data: {
        titulo: t.titulo,
        prazo: t.prazo ? new Date(`${t.prazo}T00:00:00Z`) : null,
        nota: t.nota || null,
        conversaId: t.conversaId || null,
        origem: "assistente",
      },
    });
    abertas.push(nova);
    criadas.push(nova.titulo);
  }
  revalidatePath("/", "layout");
  return Response.json({ ok: true, criadas, jaExistiam: repetidas });
}
