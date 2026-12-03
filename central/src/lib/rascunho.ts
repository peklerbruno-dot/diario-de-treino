import "server-only";
import { bd } from "./bd";
import { linkDoGmail, mensagensReais } from "./conversas";
import { assuntoDeResposta, cabecalho, destinatariosDaResposta, montarMime } from "./gmail";
import { atualizarRascunhoNoGmail, criarRascunhoNoGmail, lerThread } from "./google";

/**
 * Grava uma resposta como rascunho no Gmail, dentro da conversa, na conta
 * certa e para as pessoas certas (responder a todos, sem você). Nada é
 * enviado. Um rascunho por conversa: gravar de novo atualiza o mesmo.
 * Devolve o link da conversa no Gmail.
 */
export async function gravarRascunho(conversaId: string, texto: string, contexto = ""): Promise<string> {
  const c = await bd.conversa.findUnique({ where: { id: conversaId }, include: { conta: true } });
  if (!c) throw new Error("Conversa não encontrada.");
  const thread = await lerThread(c.conta, c.threadId, "full");
  const ms = mensagensReais(thread.messages);
  const ultima = ms[ms.length - 1];
  const { para, cc } = destinatariosDaResposta(ms, c.conta.email);
  if (!para.length) throw new Error("Não achei para quem responder nesta conversa.");
  const raw = montarMime({
    para,
    cc,
    assunto: assuntoDeResposta(cabecalho(ms[0], "Subject") || c.assunto),
    corpo: texto,
    emRespostaA: cabecalho(ultima, "Message-ID") || undefined,
    referencias: cabecalho(ultima, "References") || undefined,
  });

  const anterior = await bd.rascunho.findFirst({
    where: { conversaId, gmailDraftId: { not: null } },
    orderBy: { criadoEm: "desc" },
  });
  let draftId: string;
  try {
    if (!anterior?.gmailDraftId) throw new Error("sem anterior");
    await atualizarRascunhoNoGmail(c.conta, anterior.gmailDraftId, c.threadId, raw);
    draftId = anterior.gmailDraftId;
  } catch {
    // O anterior foi enviado ou apagado no Gmail: cria outro.
    draftId = await criarRascunhoNoGmail(c.conta, c.threadId, raw);
  }
  await bd.rascunho.create({ data: { conversaId, contexto, texto, gmailDraftId: draftId } });
  return linkDoGmail(c.conta.email, c.threadId);
}
