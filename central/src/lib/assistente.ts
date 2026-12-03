import "server-only";
import { randomBytes } from "node:crypto";
import { gravarAjuste, lerAjuste } from "./ajustes";
import { iguais } from "./auth";
import { compromissos } from "./agenda";
import { bd } from "./bd";
import { categoria } from "./categorias";
import { mensagensEmTexto, mensagensReais } from "./conversas";
import { diaEmSaoPaulo, somarDias } from "./datas";
import { lerThread } from "./google";

/**
 * A porta do assistente (o Claude, numa tarefa agendada): por aqui ele lê os
 * e-mails e as agendas das contas que a Central já tem conectadas, e deixa
 * tarefas, rascunhos e o resumo do dia. Nada é enviado a ninguém.
 *
 * Ele chega sem cookie, com uma chave só dele (gerada em Ajustes, trocável),
 * no cabeçalho "Authorization: Bearer".
 */

const AJUSTE = "assistente.chave";

export const chaveDoAssistente = () => lerAjuste(AJUSTE);

export async function novaChaveDoAssistente(): Promise<string> {
  const chave = randomBytes(24).toString("base64url");
  await gravarAjuste(AJUSTE, chave);
  return chave;
}

export async function assistenteAutorizado(req: Request): Promise<boolean> {
  const certa = await chaveDoAssistente();
  if (!certa) return false;
  const dada = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return iguais(dada, certa);
}

export const naoAutorizado = () =>
  Response.json({ erro: "Chave do assistente ausente ou errada. Gere uma em Ajustes da Central." }, { status: 401 });

/** Em quantas conversas, no máximo, o texto das mensagens vem junto. */
const MAX_COM_TEXTO = 60;

/**
 * Tudo o que o assistente precisa para decidir o dia: as conversas recentes
 * (e as antigas ainda abertas) de todas as contas, com o texto das últimas
 * mensagens; a agenda dos próximos dias; e as tarefas abertas.
 */
export async function contextoDoAssistente(dias: number) {
  const agora = new Date();
  const hoje = diaEmSaoPaulo(agora);
  const desde = new Date(agora.getTime() - dias * 86_400_000);
  const contas = await bd.conta.findMany({ orderBy: { criadoEm: "asc" } });

  const conversas = await bd.conversa.findMany({
    where: {
      OR: [
        { ultimaData: { gte: desde } },
        // As antigas que ainda estão na caixa ou esperando: podem estar sendo cobradas.
        { resolvida: false, OR: [{ naCaixa: true }, { categoria: "aguardando" }], ultimaData: { gte: new Date(agora.getTime() - 60 * 86_400_000) } },
      ],
    },
    include: { conta: true },
    orderBy: { ultimaData: "desc" },
    take: 150,
  });

  // O texto vem do Gmail na hora (a Central não guarda corpo de e-mail).
  const comTexto = new Set(conversas.slice(0, MAX_COM_TEXTO).map((c) => c.id));
  const textos = new Map<string, ReturnType<typeof mensagensEmTexto>>();
  const fila = conversas.filter((c) => comTexto.has(c.id));
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let c = fila.shift(); c; c = fila.shift()) {
        try {
          const t = await lerThread(c.conta, c.threadId, "full");
          textos.set(c.id, mensagensEmTexto(mensagensReais(t.messages), 4, 1500));
        } catch {
          // Sem o texto, vai só o resumo.
        }
      }
    }),
  );

  const [agenda, tarefas, feitos] = await Promise.all([
    compromissos(contas, new Date(`${hoje}T03:00:00Z`), new Date(`${somarDias(hoje, 8)}T03:00:00Z`)),
    bd.tarefa.findMany({ where: { feitaEm: null }, orderBy: { criadoEm: "asc" } }),
    bd.eventoFeito.findMany({ where: { feitoEm: { gte: new Date(agora.getTime() - 2 * 86_400_000) } } }),
  ]);
  const feito = new Set(feitos.map((f) => f.chave));

  return {
    agora: agora.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full", timeStyle: "short" }),
    hoje,
    contas: contas.map((c) => ({ rotulo: c.rotulo, email: c.email, problema: c.erro, atualizadaEm: c.ultimaSincronia })),
    conversas: conversas.map((c) => ({
      id: c.id,
      conta: c.conta.rotulo,
      meuEmail: c.conta.email,
      assunto: c.assunto,
      com: c.remetente,
      emailDoOutro: c.remetenteEmail,
      ultimaData: c.ultimaData,
      ultimaFoiMinha: c.ultimaDeMim,
      naCaixa: c.naCaixa,
      resolvida: c.resolvida,
      triagemDaCentral: { categoria: c.categoria, resumo: c.resumo, proximaAcao: c.proximaAcao, prazo: c.prazo },
      mensagens: textos.get(c.id) ?? null,
    })),
    agenda: agenda.map((e) => ({
      id: e.id,
      conta: e.conta,
      titulo: e.titulo,
      inicio: e.inicio,
      fim: e.fim,
      diaInteiro: e.diaInteiro,
      local: e.local ?? null,
      feito: feito.has(e.id),
    })),
    // Conversas que o Bruno disse que não eram com ele: o critério dele.
    naoEraComigo: await naoEraComigo(),
    tarefas: tarefas.map((t) => ({
      id: t.id,
      titulo: t.titulo,
      prazo: t.prazo ? t.prazo.toISOString().slice(0, 10) : null,
      nota: t.nota,
      repete: t.repete,
      conversaId: t.conversaId,
      origem: t.origem,
    })),
  };
}

export interface Briefing {
  /** "AAAA-MM-DD" do dia a que se refere. */
  dia: string;
  /** Duas ou três frases: o que importa hoje. */
  texto: string;
  /** Os destaques, cada um podendo apontar para uma conversa. */
  itens: { texto: string; conversaId?: string | null }[];
  criadoEm: string;
}

export async function lerBriefing(): Promise<Briefing | null> {
  const bruto = await lerAjuste("assistente.briefing");
  if (!bruto) return null;
  try {
    return JSON.parse(bruto) as Briefing;
  } catch {
    return null;
  }
}

export async function gravarBriefing(b: Briefing): Promise<void> {
  await gravarAjuste("assistente.briefing", JSON.stringify(b));
}

/**
 * Tira do caminho o que o assistente pôs para uma conversa: as tarefas dele
 * ainda abertas somem (não vão para "feitas", porque não foram feitas).
 */
export async function largarTarefasDaConversa(conversaId: string): Promise<void> {
  await bd.tarefa.deleteMany({ where: { conversaId, origem: "assistente", feitaEm: null } });
}

export interface NaoEraComigo {
  assunto: string;
  de: string;
  quando: string;
}

/** O que o Bruno marcou como "não é comigo": o assistente lê para aprender o critério. */
export async function naoEraComigo(): Promise<NaoEraComigo[]> {
  try {
    return JSON.parse((await lerAjuste("assistente.naoEraComigo")) || "[]") as NaoEraComigo[];
  } catch {
    return [];
  }
}

/**
 * "Não é comigo": a conversa vira informativo (e a correção fica, para a
 * triagem do Gemini também aprender), sai das listas, as tarefas que o
 * assistente criou para ela somem, e o caso entra na lista de exemplos que
 * o assistente lê antes de decidir.
 */
export async function marcarNaoEComigo(conversaId: string): Promise<void> {
  const c = await bd.conversa.findUnique({ where: { id: conversaId } });
  if (!c) return;
  await bd.$transaction([
    bd.conversa.update({ where: { id: conversaId }, data: { categoria: "informativo", corrigida: true, resolvida: true } }),
    bd.correcao.create({
      data: { remetenteEmail: c.remetenteEmail, assunto: c.assunto, de: categoria(c.categoria).nome, para: "Informativo (não é com o Bruno)" },
    }),
  ]);
  await largarTarefasDaConversa(conversaId);
  const lista = await naoEraComigo();
  lista.unshift({ assunto: c.assunto, de: `${c.remetente} <${c.remetenteEmail}>`, quando: new Date().toISOString().slice(0, 10) });
  await gravarAjuste("assistente.naoEraComigo", JSON.stringify(lista.slice(0, 60)));
}
