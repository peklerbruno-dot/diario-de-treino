import { assistenteAutorizado, contextoDoAssistente, naoAutorizado } from "@/lib/assistente";
import { sincronizarTudo } from "@/lib/sincronizar";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * GET ?dias=10&sincronizar=1 — e-mails, agenda e tarefas de todas as contas.
 * Com sincronizar=1, lê as caixas antes (sem a triagem do Gemini), para vir
 * o que chegou agora há pouco.
 */
export async function GET(req: Request) {
  if (!(await assistenteAutorizado(req))) return naoAutorizado();
  const q = new URL(req.url).searchParams;
  const dias = Math.min(30, Math.max(1, Number(q.get("dias")) || 10));
  let erros: string[] = [];
  if (q.get("sincronizar") === "1") erros = (await sincronizarTudo({ triar: false })).erros;
  return Response.json({ ...(await contextoDoAssistente(dias)), errosDaLeitura: erros });
}
