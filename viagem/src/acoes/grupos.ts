"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bd } from "@/lib/bd";
import { novoId, novoSegredo } from "@/lib/ids";
import { exigirAdmin, exigirMembro, exigirPessoa } from "@/lib/auth";
import { valoresDigitados, type ComValores } from "@/lib/formulario";
import { ehData } from "@/lib/datas";
import { ehMoeda, LISTA_DE_MOEDAS } from "@/lib/dinheiro";
import { buscarCambios } from "@/lib/cambio";
import { corDoMembro, primeiroNome, TIPOS_DE_GRUPO } from "@/lib/cores";
import { registrar } from "@/lib/atividade";
import { comoDespesa, lerSplitwise } from "@/lib/planilha";
import { saldos } from "@/lib/contas";
import { headers } from "next/headers";
import { gerarTroca } from "@/lib/troca-de-senha";
import { juntarMembros as juntarMembrosNoBanco } from "@/lib/juntar";
import { origemDe } from "@/lib/google";

const texto = (d: FormData, campo: string) => String(d.get(campo) ?? "").trim();
const TIPOS = TIPOS_DE_GRUPO.map((t) => t.valor) as string[];

function lerGrupo(dados: FormData): { erro: string } | { nome: string; tipo: string; inicio: string | null; fim: string | null; moedaBase: string } {
  const nome = texto(dados, "nome").slice(0, 60);
  const tipo = TIPOS.includes(texto(dados, "tipo")) ? texto(dados, "tipo") : "outro";
  const inicio = texto(dados, "inicio") || null;
  const fim = texto(dados, "fim") || null;
  const moedaBase = texto(dados, "moedaBase") || "BRL";
  if (nome.length < 2) return { erro: "Dê um nome ao grupo." };
  if ((inicio && !ehData(inicio)) || (fim && !ehData(fim))) return { erro: "Data inválida." };
  if (inicio && fim && fim < inicio) return { erro: "A volta está antes da ida." };
  if (!ehMoeda(moedaBase)) return { erro: "Moeda desconhecida." };
  return { nome, tipo, inicio: tipo === "viagem" ? inicio : null, fim: tipo === "viagem" ? fim : null, moedaBase };
}

export async function criarGrupo(_: ComValores, dados: FormData): Promise<ComValores> {
  const pessoa = await exigirPessoa();
  const g = lerGrupo(dados);
  if ("erro" in g) return { erro: g.erro, valores: valoresDigitados(dados) };

  const id = novoId();
  const euId = novoId();
  const outros = texto(dados, "outros")
    .split(/[,\n]/)
    .map((n) => n.trim().replace(/\s+/g, " "))
    .filter((n) => n.length >= 2)
    .slice(0, 30);
  await bd.grupo.create({
    data: {
      id,
      ...g,
      cambios: (await buscarCambios(g.moedaBase)) ?? {},
      convite: novoSegredo(),
      membros: {
        create: [
          { id: euId, nome: pessoa.nome, pessoaId: pessoa.id, admin: true, cor: corDoMembro(0) },
          ...outros.map((nome, i) => ({ id: novoId(), nome, cor: corDoMembro(i + 1) })),
        ],
      },
    },
  });
  await registrar({ grupoId: id, autorId: euId, tipo: "entrou", texto: `${primeiroNome(pessoa.nome)} criou o grupo`, envolvidos: [euId] });
  redirect(`/g/${id}/ajustes?novo=1`);
}

export async function editarGrupo(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { grupo } = await exigirAdmin(grupoId);
  const g = lerGrupo(dados);
  if ("erro" in g) return { erro: g.erro, valores: valoresDigitados(dados) };
  const mudouMoeda = g.moedaBase !== grupo.moedaBase;
  if (mudouMoeda && (await bd.despesa.count({ where: { grupoId, apagadoEm: null } }))) {
    return { erro: "Com despesas lançadas, a moeda das contas não muda — os saldos estão nela.", valores: valoresDigitados(dados) };
  }
  if (mudouMoeda && grupo.contaId) {
    return { erro: "Este grupo soma o saldo com outro. Pare de somar antes de trocar a moeda.", valores: valoresDigitados(dados) };
  }
  await bd.grupo.update({
    where: { id: grupoId },
    data: {
      ...g,
      tipo: grupo.tipo === "dupla" ? "dupla" : g.tipo,
      simplificar: texto(dados, "simplificar") === "sim",
      ...(mudouMoeda ? { cambios: (await buscarCambios(g.moedaBase)) ?? {} } : {}),
    },
  });
  revalidatePath(`/g/${grupoId}`, "layout");
  return { valores: { ...valoresDigitados(dados), ok: "1" } };
}

/** Qualquer um liga ou desliga o "simplificar dívidas" pela tela de saldos. */
export async function alternarSimplificar(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { grupo } = await exigirMembro(grupoId);
  // Grupos que somam mostram o mesmo acerto: o ajuste vale para todos eles.
  await bd.grupo.updateMany({ where: grupo.contaId ? { contaId: grupo.contaId } : { id: grupoId }, data: { simplificar: !grupo.simplificar } });
  revalidatePath(`/g/${grupoId}`, "layout");
  revalidatePath("/", "layout");
}

/**
 * Passa a somar os saldos deste grupo com os de outro: um acerto só. Todo mundo
 * dos dois vê as contas somadas, então só quem administra os dois pode ligar.
 */
export async function somarGrupos(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirAdmin(grupoId);
  const outro = await bd.grupo.findFirst({
    where: { id: texto(dados, "outroId"), tipo: { not: "dupla" }, membros: { some: { pessoaId: eu.pessoaId, admin: true, saiuEm: null } } },
  });
  const contas = [grupo.contaId, outro?.contaId].filter((x): x is string => Boolean(x));
  // Quem já soma com um terceiro o leva junto; esse também precisa ser administrado por mim.
  const envolvidos = outro ? await bd.grupo.findMany({
    where: { OR: [{ id: { in: [grupoId, outro.id] } }, { contaId: { in: contas } }] },
    include: { membros: { where: { pessoaId: eu.pessoaId, admin: true, saiuEm: null }, select: { id: true } } },
  }) : [];
  if (!eu.pessoaId || !outro || outro.id === grupoId || grupo.tipo === "dupla" || envolvidos.some((g) => !g.membros.length || g.moedaBase !== grupo.moedaBase)) {
    redirect(`/g/${grupoId}/ajustes`);
  }
  await bd.grupo.updateMany({
    where: { id: { in: envolvidos.map((g) => g.id) } },
    data: { contaId: contas[0] ?? novoId(), simplificar: grupo.simplificar },
  });
  const nomes = envolvidos.map((g) => g.nome).join(" + ");
  for (const g of envolvidos) {
    await registrar({ grupoId: g.id, autorId: g.membros[0].id, tipo: "ajuste", texto: `${primeiroNome(eu.nome)} juntou os saldos: ${nomes}`, envolvidos: [] });
    revalidatePath(`/g/${g.id}`, "layout");
  }
  revalidatePath("/", "layout");
  redirect(`/g/${grupoId}/saldos`);
}

/** Este grupo volta a ter o saldo só dele. */
export async function pararDeSomar(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirAdmin(grupoId);
  if (!grupo.contaId) return;
  await bd.grupo.update({ where: { id: grupoId }, data: { contaId: null } });
  await registrar({ grupoId, autorId: eu.id, tipo: "ajuste", texto: `${primeiroNome(eu.nome)} separou o saldo deste grupo`, envolvidos: [] });
  revalidatePath("/", "layout");
}

export async function salvarCambios(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { grupo } = await exigirMembro(grupoId);
  let cambios: Record<string, number>;
  if (texto(dados, "buscar") === "1") {
    const achados = await buscarCambios(grupo.moedaBase);
    if (!achados) return { erro: "Não consegui buscar o câmbio agora. Digite à mão." };
    cambios = achados;
  } else {
    cambios = {};
    for (const m of LISTA_DE_MOEDAS) {
      if (m === grupo.moedaBase) continue;
      const bruto = texto(dados, `cambio_${m}`).replace(",", ".");
      if (!bruto) continue;
      const n = Number(bruto);
      if (!(n > 0)) return { erro: `O câmbio de ${m} precisa ser um número maior que zero.` };
      cambios[m] = n;
    }
  }
  await bd.grupo.update({ where: { id: grupoId }, data: { cambios } });
  revalidatePath(`/g/${grupoId}`, "layout");
  return { valores: { ok: "1" } };
}

// --- Gente --------------------------------------------------------------------

export async function adicionarMembro(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu } = await exigirMembro(grupoId);
  const nome = texto(dados, "nome").replace(/\s+/g, " ").slice(0, 80);
  if (nome.length < 2) return;
  const quantos = await bd.membro.count({ where: { grupoId } });
  const id = novoId();
  await bd.membro.create({ data: { id, grupoId, nome, cor: corDoMembro(quantos) } });
  await registrar({ grupoId, autorId: eu.id, tipo: "entrou", texto: `${primeiroNome(eu.nome)} pôs ${nome} no grupo`, envolvidos: [id] });
  revalidatePath(`/g/${grupoId}`, "layout");
}

export async function renomearMembro(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu } = await exigirMembro(grupoId);
  const id = texto(dados, "membroId");
  const nome = texto(dados, "nome").replace(/\s+/g, " ").slice(0, 80);
  if (nome.length < 2) return;
  // Quem tem conta muda o nome na Conta; aqui, só os sem conta (qualquer um) e qualquer um (admin).
  const alvo = await bd.membro.findFirst({ where: { id, grupoId } });
  if (!alvo || (alvo.pessoaId && !eu.admin)) return;
  await bd.membro.update({ where: { id }, data: { nome } });
  revalidatePath(`/g/${grupoId}`, "layout");
}

/**
 * Tirar alguém do grupo. Só sai quem está quite: com saldo aberto, a pessoa
 * sumiria das contas devendo (ou tendo a receber).
 */
export async function removerMembro(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { eu } = await exigirMembro(grupoId);
  const id = texto(dados, "membroId");
  if (id !== eu.id && !eu.admin) return { erro: "Só quem administra o grupo tira outra pessoa." };
  const [despesas, pagamentos] = await Promise.all([
    bd.despesa.findMany({ where: { grupoId, apagadoEm: null }, include: { pagadores: true, partes: true } }),
    bd.pagamento.findMany({ where: { grupoId, apagadoEm: null } }),
  ]);
  const s = saldos([id], despesas.map((d) => ({ valor: d.valor, cambio: d.cambio, pagadores: d.pagadores, partes: d.partes })), pagamentos).find(
    (x) => x.membroId === id,
  );
  if (s && Math.abs(s.liquido) > 0) return { erro: "Essa pessoa ainda tem saldo aberto. Acertem antes de sair." };
  await bd.membro.updateMany({ where: { id, grupoId }, data: { saiuEm: new Date(), admin: false } });
  if (id === eu.id) redirect("/");
  revalidatePath(`/g/${grupoId}`, "layout");
  return { valores: { ok: "1" } };
}

export async function alternarAdmin(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu } = await exigirAdmin(grupoId);
  const id = texto(dados, "membroId");
  if (id === eu.id) return;
  const m = await bd.membro.findFirst({ where: { id, grupoId, pessoaId: { not: null } } });
  if (!m) return;
  await bd.membro.update({ where: { id }, data: { admin: !m.admin } });
  revalidatePath(`/g/${grupoId}/ajustes`);
}

/**
 * Soltar a conta de um membro, sem tirá-lo do grupo. É o "perdi o acesso" de
 * quem não usa o Google: a pessoa cria outra conta pelo convite, escolhe o
 * próprio nome e continua com tudo que era dela.
 */
export async function desvincularConta(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu } = await exigirAdmin(grupoId);
  const id = texto(dados, "membroId");
  if (id === eu.id) return;
  await bd.membro.updateMany({ where: { id, grupoId }, data: { pessoaId: null, admin: false } });
  revalidatePath(`/g/${grupoId}/ajustes`);
}

export async function trocarConvite(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  await exigirAdmin(grupoId);
  await bd.grupo.update({ where: { id: grupoId }, data: { convite: novoSegredo() } });
  revalidatePath(`/g/${grupoId}/ajustes`);
}

export async function arquivarGrupo(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { grupo } = await exigirAdmin(grupoId);
  await bd.grupo.update({ where: { id: grupoId }, data: { arquivadoEm: grupo.arquivadoEm ? null : new Date() } });
  revalidatePath("/", "layout");
  redirect(grupo.arquivadoEm ? `/g/${grupoId}` : "/");
}

/** Apagar o grupo de vez. Só o admin, e só digitando o nome — não tem volta. */
export async function apagarGrupo(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { grupo } = await exigirAdmin(grupoId);
  if (texto(dados, "confirmacao").toLowerCase() !== grupo.nome.trim().toLowerCase()) {
    return { erro: `Digite “${grupo.nome}” para confirmar.` };
  }
  await bd.grupo.delete({ where: { id: grupoId } });
  revalidatePath("/", "layout");
  redirect("/");
}

// --- Despesa com um amigo, fora de grupo -------------------------------------

/**
 * "Despesa só entre nós dois": acha (ou cria) o grupo escondido da dupla e
 * abre a despesa nova nele. Só com quem já divide algum grupo comigo.
 */
export async function despesaComAmigo(dados: FormData): Promise<void> {
  const eu = await exigirPessoa();
  const outroId = texto(dados, "pessoaId");
  if (!outroId || outroId === eu.id) return;
  const juntos = await bd.membro.findFirst({
    where: { pessoaId: outroId, saiuEm: null, grupo: { membros: { some: { pessoaId: eu.id, saiuEm: null } } } },
    include: { pessoa: true },
  });
  if (!juntos?.pessoa) return;

  const existente = await bd.grupo.findFirst({
    where: {
      tipo: "dupla",
      AND: [{ membros: { some: { pessoaId: eu.id } } }, { membros: { some: { pessoaId: outroId } } }],
    },
    select: { id: true },
  });
  let id = existente?.id;
  if (!id) {
    id = novoId();
    const meuMembro = novoId();
    await bd.grupo.create({
      data: {
        id,
        nome: `${primeiroNome(eu.nome)} e ${primeiroNome(juntos.pessoa.nome)}`,
        tipo: "dupla",
        moedaBase: "BRL",
        convite: novoSegredo(),
        membros: {
          create: [
            { id: meuMembro, nome: eu.nome, pessoaId: eu.id, admin: true, cor: corDoMembro(0) },
            { id: novoId(), nome: juntos.pessoa.nome, pessoaId: outroId, admin: true, cor: corDoMembro(1) },
          ],
        },
      },
    });
  }
  redirect(`/g/${id}/nova`);
}

// --- Importar do Splitwise ----------------------------------------------------

export type RespostaDaImportacao = ComValores & { resumo?: string };

/**
 * Traz o histórico de um grupo do Splitwise (o CSV de "Export as
 * spreadsheet"). Quem importa diz quem é cada nome da planilha: alguém do
 * grupo ou uma pessoa nova, sem conta — adivinhar criava gente duplicada. Os saldos ficam exatamente como
 * estavam no Splitwise.
 */
export async function importarSplitwise(_: RespostaDaImportacao | null, dados: FormData): Promise<RespostaDaImportacao> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirAdmin(grupoId);
  const csv = String(dados.get("csv") ?? "");
  if (!csv.trim()) return { erro: "Escolha o arquivo .csv exportado do Splitwise." };
  if (csv.length > 3_000_000) return { erro: "Arquivo grande demais." };

  let lido;
  try {
    lido = lerSplitwise(csv);
  } catch (e) {
    return { erro: (e as Error).message };
  }
  if (!lido.linhas.length) return { erro: "Não achei despesas nessa planilha." };

  const cambios = (grupo.cambios as Record<string, number>) ?? {};
  const semCambio = [...new Set(lido.linhas.map((l) => l.moeda))].filter((m) => m !== grupo.moedaBase && !(ehMoeda(m) && cambios[m] > 0));
  if (semCambio.length) return { erro: `A planilha tem valores em ${semCambio.join(", ")}. Salve antes quanto vale em ${grupo.moedaBase}, em Câmbio, aqui em cima.` };

  const membros = await bd.membro.findMany({ where: { grupoId } });
  const mapa = new Map<string, string>();
  const novos: string[] = [];
  for (const [i, nome] of lido.pessoas.entries()) {
    const quem = texto(dados, `quem_${i}`);
    if (quem === "nova") {
      const id = novoId();
      mapa.set(nome, id);
      novos.push(nome);
    } else if (membros.some((m) => m.id === quem && !m.saiuEm)) {
      if ([...mapa.values()].includes(quem)) return { erro: "Duas pessoas da planilha estão marcadas como a mesma pessoa do grupo." };
      mapa.set(nome, quem);
    } else return { erro: `Diga quem é “${nome}”.` };
  }
  for (const [i, nome] of novos.entries()) {
    await bd.membro.create({ data: { id: mapa.get(nome)!, grupoId, nome: nome.slice(0, 80), cor: corDoMembro(membros.length + i) } });
  }

  let despesas = 0;
  let acertos = 0;
  for (const l of lido.linhas) {
    const cambio = l.moeda === grupo.moedaBase ? 1 : cambios[l.moeda];
    const moeda = l.moeda;
    const d = comoDespesa(l);
    if (l.ehPagamento && d.pagadores.length === 1 && d.partes.length === 1) {
      // Pagamento: quem pagou ficou com efeito positivo.
      await bd.pagamento.create({
        data: {
          id: novoId(),
          grupoId,
          deId: mapa.get(d.pagadores[0].pessoa)!,
          paraId: mapa.get(d.partes[0].pessoa)!,
          valor: Math.round(d.total * cambio),
          data: l.data,
          notas: "Importado do Splitwise",
          metodo: "outro",
          criadoPorId: eu.id,
        },
      });
      acertos++;
      continue;
    }
    await bd.despesa.create({
      data: {
        id: novoId(),
        grupoId,
        descricao: l.descricao.slice(0, 140),
        categoria: l.categoria,
        data: l.data,
        valor: d.total,
        moeda,
        cambio,
        modo: "exato",
        notas: `Importado do Splitwise (custo original: ${(l.custo / 100).toFixed(2).replace(".", ",")} ${l.moeda}).`,
        criadoPorId: eu.id,
        pagadores: { create: d.pagadores.map((p) => ({ membroId: mapa.get(p.pessoa)!, valor: p.valor })) },
        partes: { create: d.partes.map((p) => ({ membroId: mapa.get(p.pessoa)!, valor: p.valor, peso: p.valor })) },
      },
    });
    despesas++;
  }
  const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
  const resumo = `${n(despesas, "despesa", "despesas")} e ${n(acertos, "pagamento", "pagamentos")}${novos.length ? `, com ${n(novos.length, "pessoa nova", "pessoas novas")}` : ""}.`;
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: "importacao",
    texto: `${primeiroNome(eu.nome)} importou do Splitwise: ${resumo}`,
    envolvidos: [...mapa.values()],
    avisar: "todos",
    aviso: { titulo: `📥 ${grupo.nome}`, url: `/g/${grupoId}`, corpo: `${primeiroNome(eu.nome)} importou o histórico do Splitwise.` },
  });
  revalidatePath(`/g/${grupoId}`, "layout");
  return { resumo };
}

export type RespostaDoLink = { erro?: string; link?: string };

/**
 * Gerar o link de nova senha de alguém do grupo. Só quem administra, e só
 * para quem tem conta. O link volta para a tela, que oferece copiar ou mandar
 * pelo WhatsApp.
 */
export async function gerarLinkDeSenha(grupoId: string, membroId: string): Promise<RespostaDoLink> {
  const { eu } = await exigirAdmin(grupoId);
  const m = await bd.membro.findFirst({ where: { id: membroId, grupoId, saiuEm: null, pessoaId: { not: null } } });
  if (!m?.pessoaId) return { erro: "Essa pessoa ainda não tem conta — ela entra pelo convite." };
  if (m.id === eu.id) return { erro: "Para trocar a sua senha, use a aba Conta." };
  const token = await gerarTroca(m.pessoaId, eu.pessoaId);
  const h = await headers();
  return { link: `${origemDe(h)}/nova-senha/${token}` };
}

/**
 * "É a mesma pessoa que…": junta um membro sem conta em outro membro do
 * grupo. Só quem administra.
 */
export async function juntarPessoas(grupoId: string, deId: string, paraId: string): Promise<{ erro?: string; ok?: boolean }> {
  const { eu } = await exigirAdmin(grupoId);
  if (!deId || !paraId || deId === paraId) return { erro: "Escolha outra pessoa." };
  const [de, para] = await Promise.all([
    bd.membro.findFirst({ where: { id: deId, grupoId, saiuEm: null } }),
    bd.membro.findFirst({ where: { id: paraId, grupoId, saiuEm: null } }),
  ]);
  if (!de || !para) return { erro: "Essa pessoa não está mais no grupo." };
  if (de.pessoaId) return { erro: "Só dá para juntar quem ainda não tem conta." };
  await juntarMembrosNoBanco(grupoId, de.id, para.id);
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: "entrou",
    texto: `${primeiroNome(eu.nome)} juntou “${de.nome}” com ${para.nome}: era a mesma pessoa`,
    envolvidos: [para.id],
  });
  revalidatePath(`/g/${grupoId}`, "layout");
  revalidatePath("/", "layout");
  return { ok: true };
}
