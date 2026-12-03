"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { gravarAjuste } from "@/lib/ajustes";
import { gravarRascunho } from "@/lib/rascunho";
import { anotar } from "@/lib/tarefas";
import { ehRepeticao, proximaOcorrencia } from "@/lib/repeticao";
import { largarTarefasDaConversa, marcarNaoEComigo, novaChaveDoAssistente } from "@/lib/assistente";
import { diaEmSaoPaulo } from "@/lib/datas";
import { novaChaveDoIphone } from "@/lib/iphone";
import { enviarResumo } from "@/lib/resumo";
import { agendaEmTexto, compromissos } from "@/lib/agenda";
import { exigirSessao } from "@/lib/auth";
import { bd } from "@/lib/bd";
import { DEPENDEM_DE_MIM, IDS_DE_CATEGORIA, categoria as nomeDaCategoria, type Categoria } from "@/lib/categorias";
import { linkDoGmail, mensagensEmTexto } from "@/lib/conversas";
import { corpoEmTexto, semCitacao, cabecalho, separarEndereco } from "@/lib/gmail";
import {
  arquivarThread,
  baixarAnexo,
  criarEvento,
  criarEventoDeDiaInteiro,
  lerThread,
  listarEnviadas,
  salvarNoDrive,
} from "@/lib/google";
import { descreverEstilo, iaConfigurada, rascunhar } from "@/lib/ia";

type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

const falha = (e: unknown): { ok: false; erro: string } => {
  console.error(e);
  return { ok: false, erro: e instanceof Error ? e.message : "Algo deu errado." };
};

async function conversaComConta(id: string) {
  const c = await bd.conversa.findUnique({ where: { id }, include: { conta: true } });
  if (!c) throw new Error("Conversa não encontrada.");
  return c;
}

// ——— Rascunho ———

export async function gerarRascunho(
  conversaId: string,
  contexto: string,
  versaoAnterior?: string,
): Promise<Resultado<{ texto: string }>> {
  await exigirSessao();
  try {
    if (!iaConfigurada()) throw new Error("Falta GEMINI_API_KEY na Vercel.");
    const c = await conversaComConta(conversaId);
    const [thread, contas, regras] = await Promise.all([
      lerThread(c.conta, c.threadId, "full"),
      bd.conta.findMany(),
      bd.instrucao.findMany({ orderBy: { criadoEm: "asc" } }),
    ]);
    const agora = new Date();
    const agenda = await compromissos(contas, agora, new Date(agora.getTime() + 14 * 86_400_000));
    const nota = (await bd.contato.findUnique({ where: { email: c.remetenteEmail } }))?.nota;
    const texto = await rascunhar({
      meuEmail: c.conta.email,
      conta: c.conta.rotulo,
      assunto: c.assunto,
      mensagens: mensagensEmTexto(thread.messages ?? [], 8, 6000),
      contexto: nota ? `${contexto}\n\n(Nota do BP sobre ${c.remetente}: ${nota})`.trim() : contexto,
      estilo: c.conta.estilo,
      agenda: agendaEmTexto(agenda),
      regras: regras.map((r) => r.texto),
      versaoAnterior,
    });
    return { ok: true, texto };
  } catch (e) {
    return falha(e);
  }
}

/** Grava o rascunho no Gmail, dentro da conversa. Nada é enviado. */
export async function salvarRascunho(
  conversaId: string,
  texto: string,
  contexto: string,
): Promise<Resultado<{ link: string }>> {
  await exigirSessao();
  try {
    const link = await gravarRascunho(conversaId, texto, contexto);
    revalidatePath(`/conversa/${conversaId}`);
    return { ok: true, link };
  } catch (e) {
    return falha(e);
  }
}

// ——— Triagem à mão ———

export async function corrigirCategoria(conversaId: string, nova: string): Promise<void> {
  await exigirSessao();
  if (!(IDS_DE_CATEGORIA as string[]).includes(nova)) return;
  const c = await bd.conversa.findUnique({ where: { id: conversaId } });
  if (!c || c.categoria === nova) return;
  await bd.$transaction([
    bd.conversa.update({ where: { id: conversaId }, data: { categoria: nova, corrigida: true } }),
    // Fora das categorias que pedem algo dele, a tarefa do assistente não faz sentido.
    ...(DEPENDEM_DE_MIM.includes(nova as Categoria)
      ? []
      : [bd.tarefa.deleteMany({ where: { conversaId, origem: "assistente", feitaEm: null } })]),
    bd.correcao.create({
      data: {
        remetenteEmail: c.remetenteEmail,
        assunto: c.assunto,
        de: nomeDaCategoria(c.categoria).nome,
        para: nomeDaCategoria(nova).nome,
      },
    }),
  ]);
  revalidatePath("/", "layout");
}

export async function marcarResolvida(conversaId: string, resolvida: boolean): Promise<void> {
  await exigirSessao();
  await bd.conversa.update({ where: { id: conversaId }, data: { resolvida } });
  if (resolvida) await largarTarefasDaConversa(conversaId);
  revalidatePath("/", "layout");
}

/** "Não é comigo": some de tudo e ensina o critério (ver marcarNaoEComigo). */
export async function naoEComigo(conversaId: string): Promise<void> {
  await exigirSessao();
  await marcarNaoEComigo(conversaId);
  revalidatePath("/", "layout");
}

export async function arquivarNoGmail(conversaId: string): Promise<Resultado> {
  await exigirSessao();
  try {
    const c = await conversaComConta(conversaId);
    await arquivarThread(c.conta, c.threadId);
    await bd.conversa.update({ where: { id: conversaId }, data: { naCaixa: false, resolvida: true } });
    await largarTarefasDaConversa(conversaId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return falha(e);
  }
}

// ——— Agenda e Drive ———

export async function porPrazoNaAgenda(conversaId: string): Promise<Resultado<{ link: string }>> {
  await exigirSessao();
  try {
    const c = await conversaComConta(conversaId);
    if (!c.prazo) throw new Error("Esta conversa não tem prazo.");
    const evento = await criarEventoDeDiaInteiro(
      c.conta,
      c.prazo.toISOString().slice(0, 10),
      `Prazo: ${c.proximaAcao || c.assunto}`,
      `${c.resumo}\n\nConversa: ${linkDoGmail(c.conta.email, c.threadId)}`,
    );
    return { ok: true, link: evento.htmlLink ?? "" };
  } catch (e) {
    return falha(e);
  }
}

export async function salvarAnexo(
  conversaId: string,
  anexo: { mensagemId: string; anexoId: string; nome: string; tipo: string },
): Promise<Resultado<{ link: string }>> {
  await exigirSessao();
  try {
    const c = await conversaComConta(conversaId);
    const conteudo = await baixarAnexo(c.conta, anexo.mensagemId, anexo.anexoId);
    const subpasta = nomeDaCategoria(c.categoria).nome;
    const link = await salvarNoDrive(c.conta, subpasta, anexo.nome, anexo.tipo, conteudo);
    return { ok: true, link };
  } catch (e) {
    return falha(e);
  }
}

// ——— Ajustes ———

export async function renomearConta(dados: FormData): Promise<void> {
  await exigirSessao();
  const id = String(dados.get("id"));
  const rotulo = String(dados.get("rotulo") ?? "").trim().slice(0, 20);
  if (rotulo) await bd.conta.update({ where: { id }, data: { rotulo } });
  revalidatePath("/", "layout");
}

export async function removerConta(id: string): Promise<void> {
  await exigirSessao();
  await bd.conta.delete({ where: { id } });
  revalidatePath("/", "layout");
}

/** Lê os seus últimos e-mails enviados e descreve como você escreve. */
export async function aprenderEstilo(contaId: string): Promise<Resultado<{ estilo: string }>> {
  await exigirSessao();
  try {
    if (!iaConfigurada()) throw new Error("Falta GEMINI_API_KEY na Vercel.");
    const conta = await bd.conta.findUniqueOrThrow({ where: { id: contaId } });
    const enviadas = await listarEnviadas(conta, 25);
    const amostra = enviadas
      .map((m) => ({
        para: separarEndereco(cabecalho(m, "To").split(",")[0] ?? "").email,
        texto: semCitacao(corpoEmTexto(m)).slice(0, 1500),
      }))
      .filter((e) => e.texto.length > 20);
    if (amostra.length < 3) throw new Error("Poucos e-mails enviados nesta conta para aprender o estilo.");
    const estilo = await descreverEstilo(conta.rotulo, amostra);
    await bd.conta.update({ where: { id: contaId }, data: { estilo } });
    revalidatePath("/ajustes");
    return { ok: true, estilo };
  } catch (e) {
    return falha(e);
  }
}

export async function salvarEstilo(dados: FormData): Promise<void> {
  await exigirSessao();
  await bd.conta.update({
    where: { id: String(dados.get("id")) },
    data: { estilo: String(dados.get("estilo") ?? "").trim() || null },
  });
  revalidatePath("/ajustes");
}

export async function adicionarInstrucao(dados: FormData): Promise<void> {
  await exigirSessao();
  const texto = String(dados.get("texto") ?? "").trim().slice(0, 500);
  if (texto) await bd.instrucao.create({ data: { texto } });
  revalidatePath("/ajustes");
}

export async function removerInstrucao(id: string): Promise<void> {
  await exigirSessao();
  await bd.instrucao.delete({ where: { id } });
  revalidatePath("/ajustes");
}

/** Esquece a triagem de tudo: a próxima rodada classifica de novo com as regras atuais. */
export async function refazerTriagem(): Promise<void> {
  await exigirSessao();
  await bd.conversa.updateMany({ data: { classificadaMsgId: null } });
  revalidatePath("/ajustes");
}

// ——— Tarefas ———

export async function criarTarefa(titulo: string, prazo: string | null): Promise<void> {
  await exigirSessao();
  if (!titulo.trim()) return;
  await anotar(titulo, prazo);
  revalidatePath("/", "layout");
}

/**
 * Adia um item até o dia escolhido. Uma conversa some das listas até lá (ou
 * até chegar mensagem nova); uma tarefa sua só muda de prazo.
 */
export async function adiar(chave: string, dia: string): Promise<void> {
  await exigirSessao();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return;
  const [tipo, id] = chave.split(":");
  if (tipo === "c") await bd.conversa.update({ where: { id }, data: { adiadaAte: new Date(`${dia}T03:00:00Z`) } });
  else if (tipo === "t") await bd.tarefa.update({ where: { id }, data: { prazo: new Date(`${dia}T00:00:00Z`) } });
  revalidatePath("/", "layout");
}

export async function concluirTarefa(id: string, feita: boolean): Promise<void> {
  await exigirSessao();
  const t = await bd.tarefa.update({ where: { id }, data: { feitaEm: feita ? new Date() : null } });
  if (feita) {
    // A tarefa que veio de um e-mail resolve a conversa junto.
    if (t.conversaId) await bd.conversa.updateMany({ where: { id: t.conversaId }, data: { resolvida: true } });
    // A que se repete já deixa a próxima marcada.
    if (ehRepeticao(t.repete)) {
      const hoje = diaEmSaoPaulo();
      const proxima = proximaOcorrencia(t.repete, t.prazo ? t.prazo.toISOString().slice(0, 10) : hoje, hoje);
      await bd.tarefa.create({
        data: { titulo: t.titulo, nota: t.nota, repete: t.repete, origem: t.origem, prazo: new Date(`${proxima}T00:00:00Z`) },
      });
    }
  }
  revalidatePath("/", "layout");
}

/** Marca (ou desmarca) um compromisso da agenda como feito. */
export async function marcarEvento(chave: string, feito: boolean): Promise<void> {
  await exigirSessao();
  if (feito) await bd.eventoFeito.upsert({ where: { chave }, create: { chave }, update: {} });
  else await bd.eventoFeito.deleteMany({ where: { chave } });
  revalidatePath("/", "layout");
}

// ——— Assistente ———

/** Gera (ou troca) a chave com que o assistente entra na Central. */
export async function gerarChaveDoAssistente(): Promise<void> {
  await exigirSessao();
  await novaChaveDoAssistente();
  revalidatePath("/ajustes");
}

/** O que dá para mudar numa tarefa sua: o texto, o prazo e o porquê. */
export async function salvarTarefa(
  id: string,
  dados: { titulo: string; prazo: string | null; nota: string; repete?: string | null },
): Promise<void> {
  await exigirSessao();
  const titulo = dados.titulo.trim().slice(0, 300);
  if (!titulo) return;
  const prazo = dados.prazo && /^\d{4}-\d{2}-\d{2}$/.test(dados.prazo) ? new Date(`${dados.prazo}T00:00:00Z`) : null;
  await bd.tarefa.update({
    where: { id },
    data: { titulo, prazo, nota: dados.nota.trim().slice(0, 4000) || null, repete: ehRepeticao(dados.repete) ? dados.repete : null },
  });
  revalidatePath("/", "layout");
}

export async function apagarTarefa(id: string): Promise<void> {
  await exigirSessao();
  await bd.tarefa.delete({ where: { id } });
  revalidatePath("/", "layout");
}

// ——— Resumo da manhã ———

export async function salvarResumo(dados: FormData): Promise<void> {
  await exigirSessao();
  await gravarAjuste("resumo.ligado", dados.get("ligado") === "on" ? "1" : "0");
  const conta = String(dados.get("conta") ?? "");
  if (conta) await gravarAjuste("resumo.conta", conta);
  revalidatePath("/ajustes");
}

export async function enviarResumoAgora(): Promise<Resultado<{ para: string }>> {
  await exigirSessao();
  try {
    const h = await headers();
    const base = process.env.APP_URL?.replace(/\/+$/, "") || `https://${h.get("host")}`;
    const para = await enviarResumo(base);
    return { ok: true, para };
  } catch (e) {
    return falha(e);
  }
}

// ——— Contatos ———

export async function salvarNotaDoContato(email: string, nota: string): Promise<void> {
  await exigirSessao();
  const e = email.trim().toLowerCase();
  if (!e.includes("@")) return;
  const n = nota.trim().slice(0, 1000);
  await bd.contato.upsert({ where: { email: e }, create: { email: e, nota: n }, update: { nota: n } });
}

/** Põe na agenda o compromisso que a triagem achou no e-mail. */
export async function porEventoNaAgenda(conversaId: string): Promise<Resultado<{ link: string }>> {
  await exigirSessao();
  try {
    const c = await conversaComConta(conversaId);
    if (!c.eventoInicio || !c.eventoFim || !c.eventoTitulo) throw new Error("Esta conversa não tem compromisso com hora.");
    const e = await criarEvento(c.conta, c.eventoTitulo, c.eventoInicio, c.eventoFim, `Conversa: ${linkDoGmail(c.conta.email, c.threadId)}`);
    return { ok: true, link: e.htmlLink ?? "" };
  } catch (e) {
    return falha(e);
  }
}

// ——— iPhone ———

/** Gera (ou troca) a chave do widget e do atalho. A antiga para de valer. */
export async function gerarChaveDoIphone(): Promise<void> {
  await exigirSessao();
  await novaChaveDoIphone();
  revalidatePath("/ajustes");
}

/**
 * O nome do arquivo de verificação que o Google Search Console pede
 * ("google1a2b3c.html"). A Central passa a servi-lo na raiz do endereço.
 */
export async function salvarVerificacaoGoogle(dados: FormData): Promise<void> {
  await exigirSessao();
  const nome = String(dados.get("arquivo") ?? "")
    .trim()
    .replace(/^.*\//, "");
  await gravarAjuste("google.verificacao", /^google[0-9a-f]+\.html$/.test(nome) ? nome : "");
  revalidatePath("/ajustes");
}
