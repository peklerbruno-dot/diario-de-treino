import { lerAjuste } from "@/lib/ajustes";

export const dynamic = "force-dynamic";

/**
 * O arquivo com que o Google Search Console confirma que o endereço da
 * Central é do Bruno (preciso para publicar o app no Google e acabar com o
 * corte de acesso a cada 7 dias). O nome do arquivo é guardado em Ajustes;
 * qualquer outro endereço aqui não existe.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ verificacao: string }> }) {
  const { verificacao } = await params;
  const esperado = await lerAjuste("google.verificacao");
  if (!esperado || verificacao !== esperado) return new Response("Não encontrado.", { status: 404 });
  return new Response(`google-site-verification: ${esperado}`, { headers: { "content-type": "text/html; charset=utf-8" } });
}
