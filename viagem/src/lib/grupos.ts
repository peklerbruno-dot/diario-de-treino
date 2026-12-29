import "server-only";
import { cache } from "react";
import { exigirMembro } from "./auth";
import { bd } from "./bd";
import { dividasPorPar, efeitos, naBase, saldos, simplificar, type Saldo, type Transferencia } from "./contas";
import { casarMembros } from "./juntos";

/**
 * As consultas que as telas fazem: um grupo inteiro com seus saldos, e o
 * balanço de uma pessoa somando todos os grupos (a tela Início e a de Amigos).
 */

export type MembroVisto = {
  id: string;
  nome: string;
  cor: string;
  foto: string;
  pix: string;
  pessoaId: string | null;
  admin: boolean;
  saiu: boolean;
};

export async function membrosDoGrupo(grupoId: string): Promise<MembroVisto[]> {
  const ms = await bd.membro.findMany({
    where: { grupoId },
    include: { pessoa: { select: { foto: true, pix: true } } },
    orderBy: { criadoEm: "asc" },
  });
  return ms.map((m) => ({
    id: m.id,
    nome: m.nome,
    cor: m.cor,
    foto: m.pessoa?.foto ?? "",
    pix: m.pessoa?.pix || m.pix,
    pessoaId: m.pessoaId,
    admin: m.admin,
    saiu: Boolean(m.saiuEm),
  }));
}

/**
 * O que está gravado do grupo, tudo pedido ao banco ao mesmo tempo. Com
 * `include`, o Prisma busca as despesas e só depois, uma de cada vez, as
 * tabelas ligadas a elas — e cada ida ao banco é espera na tela.
 *
 * Fica guardado durante o desenho de uma página: a tela pode começar a buscar
 * antes de saber quem está olhando (ver `abrirGrupo`).
 */
const dadosDoGrupo = cache(async (grupoId: string) => {
  const daqui = { despesa: { grupoId, apagadoEm: null } };
  const [membros, crus, pagadores, partes, comentarios, recibos, pagamentos] = await Promise.all([
    membrosDoGrupo(grupoId),
    bd.despesa.findMany({ where: { grupoId, apagadoEm: null }, orderBy: [{ data: "desc" }, { criadoEm: "desc" }] }),
    bd.pagadorDespesa.findMany({ where: daqui }),
    bd.parteDespesa.findMany({ where: daqui }),
    bd.comentario.groupBy({ by: ["despesaId"], where: { ...daqui, apagadoEm: null }, _count: true }),
    bd.recibo.findMany({ where: daqui, select: { despesaId: true } }),
    bd.pagamento.findMany({ where: { grupoId, apagadoEm: null }, orderBy: [{ data: "desc" }, { criadoEm: "desc" }] }),
  ]);
  // A ordem decide para quem vai o centavo que sobra: sempre a dos membros.
  const ordem = new Map(membros.map((m, i) => [m.id, i]));
  const porDespesa = <T extends { despesaId: string; membroId: string }>(linhas: T[]) => {
    const mapa = new Map<string, T[]>();
    for (const l of linhas) {
      const lista = mapa.get(l.despesaId);
      if (lista) lista.push(l);
      else mapa.set(l.despesaId, [l]);
    }
    for (const lista of mapa.values()) lista.sort((x, y) => (ordem.get(x.membroId) ?? 0) - (ordem.get(y.membroId) ?? 0));
    return mapa;
  };
  const quemPagou = porDespesa(pagadores);
  const quemDeve = porDespesa(partes);
  const quantos = new Map(comentarios.map((x) => [x.despesaId, x._count]));
  const comRecibo = new Set(recibos.map((r) => r.despesaId));
  const despesas = crus.map((d) => ({
    ...d,
    pagadores: quemPagou.get(d.id) ?? [],
    partes: quemDeve.get(d.id) ?? [],
    _count: { comentarios: quantos.get(d.id) ?? 0 },
    recibo: comRecibo.has(d.id) ? { despesaId: d.id } : null,
  }));
  return { membros, despesas, pagamentos };
});

/**
 * O começo de toda tela do grupo: confere quem é e, ao mesmo tempo, já busca os
 * dados. Quem não é do grupo não passa de `exigirMembro` e não vê nada.
 */
export async function abrirGrupo(grupoId: string) {
  const [quem] = await Promise.all([exigirMembro(grupoId), dadosDoGrupo(grupoId)]);
  const [c, conta] = await Promise.all([contasDoGrupo(grupoId, quem.grupo.simplificar), contaDoGrupo(quem.grupo)]);
  return { ...quem, c, conta };
}

/** Tudo que a tela do grupo mostra, calculado de uma vez. */
export async function contasDoGrupo(grupoId: string, simplificado: boolean) {
  const { membros, despesas, pagamentos } = await dadosDoGrupo(grupoId);

  const paraSaldo = despesas.map((d) => ({ valor: d.valor, cambio: d.cambio, pagadores: d.pagadores, partes: d.partes }));
  const lista = saldos(
    membros.map((m) => m.id),
    paraSaldo,
    pagamentos,
  );
  const pares = dividasPorPar(paraSaldo, pagamentos);
  const transferencias = simplificado ? simplificar(lista) : pares;
  return {
    membros,
    despesas: despesas.map((d, i) => ({ ...d, efeitos: efeitos(paraSaldo[i]), naBase: naBase(paraSaldo[i]).total })),
    pagamentos,
    saldos: lista,
    transferencias,
    /** As dívidas como nasceram, sem simplificar — é o que explica as de cima. */
    pares,
    paraSaldo,
    total: paraSaldo.reduce((a, d) => a + naBase(d).total, 0),
  };
}

export type ContasDoGrupo = Awaited<ReturnType<typeof contasDoGrupo>>;

/** Os grupos que somam os saldos com este, ele incluído, do mais antigo ao mais novo. */
const gruposDaConta = cache((contaId: string) => bd.grupo.findMany({ where: { contaId }, orderBy: [{ criadoEm: "asc" }, { id: "asc" }] }));

/** Onde registrar um pagamento entre dois: um grupo em que os dois estão, com os ids de lá. */
export type Par = { grupoId: string; deId: string; paraId: string };

/**
 * O saldo que vale para acertar: o do grupo ou, quando ele soma com outros, o
 * de todos juntos. As contas têm o mesmo formato nos dois casos. Cada pessoa
 * aparece uma vez só, com o id deste grupo (ou o do outro, se não está aqui).
 */
export async function contaDoGrupo(grupo: { id: string; nome: string; simplificar: boolean; contaId: string | null }) {
  const grupos = grupo.contaId ? await gruposDaConta(grupo.contaId) : [];
  if (grupos.length < 2) {
    return {
      ...(await contasDoGrupo(grupo.id, grupo.simplificar)),
      grupos: [{ id: grupo.id, nome: grupo.nome }],
      junta: false,
      par: (deId: string, paraId: string): Par | null => ({ grupoId: grupo.id, deId, paraId }),
    };
  }
  const lidos = await Promise.all(grupos.map((g) => contasDoGrupo(g.id, grupo.simplificar)));
  const pessoas = casarMembros(lidos.map((c) => c.membros));
  const donoDe = new Map(lidos.flatMap((c, i) => c.membros.map((m) => [m.id, grupos[i].id] as const)));
  const local = new Map<string, string>();
  const comum = new Map<string, string>();
  const outrosIds = new Map<string, string[]>();
  const membros = pessoas.map((p) => {
    const eu = p.find((m) => donoDe.get(m.id) === grupo.id) ?? p[0];
    for (const m of p) local.set(m.id, eu.id);
    comum.set(eu.id, p[0].id);
    outrosIds.set(eu.id, p.map((m) => m.id));
    return {
      ...eu,
      foto: eu.foto || (p.find((m) => m.foto)?.foto ?? ""),
      pix: eu.pix || (p.find((m) => m.pix)?.pix ?? ""),
      pessoaId: eu.pessoaId ?? p.find((m) => m.pessoaId)?.pessoaId ?? null,
      saiu: p.every((m) => m.saiu),
    };
  });
  const aqui = (id: string) => local.get(id) ?? id;
  const trocar = <T extends { membroId: string }>(xs: T[]) => xs.map((x) => ({ ...x, membroId: aqui(x.membroId) }));

  const recentes = (a: { data: string; criadoEm: Date }, b: { data: string; criadoEm: Date }) =>
    b.data.localeCompare(a.data) || b.criadoEm.getTime() - a.criadoEm.getTime();
  const despesas = lidos
    .flatMap((c) => c.despesas)
    .sort(recentes)
    .map((d) => ({ ...d, pagadores: trocar(d.pagadores), partes: trocar(d.partes), efeitos: Object.fromEntries(Object.entries(d.efeitos).map(([k, v]) => [aqui(k), v])) }));
  const pagamentos = lidos
    .flatMap((c) => c.pagamentos)
    .sort(recentes)
    .map((p) => ({ ...p, deId: aqui(p.deId), paraId: aqui(p.paraId) }));
  const paraSaldo = despesas.map((d) => ({ valor: d.valor, cambio: d.cambio, pagadores: d.pagadores, partes: d.partes }));
  const lista = saldos(membros.map((m) => m.id), paraSaldo, pagamentos);
  const pares = dividasPorPar(paraSaldo, pagamentos);
  // Os empates se resolvem pelo id: com o id comum, a conta sai igual vista de qualquer um dos grupos.
  const simples = simplificar(lista.map((s) => ({ ...s, membroId: comum.get(s.membroId) ?? s.membroId })));
  return {
    membros,
    despesas,
    pagamentos,
    saldos: lista,
    transferencias: grupo.simplificar ? simples.map((t) => ({ ...t, deId: aqui(t.deId), paraId: aqui(t.paraId) })) : pares,
    pares,
    paraSaldo,
    total: lidos.reduce((a, c) => a + c.total, 0),
    grupos: grupos.map((g) => ({ id: g.id, nome: g.nome })),
    junta: true,
    par: (deId: string, paraId: string): Par | null => {
      const ordem = [grupo.id, ...grupos.map((g) => g.id).filter((g) => g !== grupo.id)];
      for (const g of ordem) {
        const membro = (id: string) => outrosIds.get(id)?.find((x) => donoDe.get(x) === g);
        const de = membro(deId);
        const para = membro(paraId);
        if (de && para) return { grupoId: g, deId: de, paraId: para };
      }
      return null;
    },
  };
}

export type ContaDoGrupo = Awaited<ReturnType<typeof contaDoGrupo>>;

/** "Méxikito + Puerto", com o grupo que está na tela primeiro. */
export const nomeDaConta = (conta: Pick<ContaDoGrupo, "grupos">, grupoId: string) =>
  [...conta.grupos].sort((a, b) => Number(b.id === grupoId) - Number(a.id === grupoId)).map((g) => g.nome).join(" + ");

export type Amigo = {
  chave: string;
  nome: string;
  cor: string;
  foto: string;
  pessoaId: string | null;
  /** Positivo: te deve. Negativo: você deve. Em centavos, por moeda. */
  porMoeda: Record<string, number>;
  porGrupo: { grupoId: string; grupoNome: string; tipo: string; moeda: string; valor: number; membroId: string }[];
};

/**
 * O balanço de uma pessoa somando todos os grupos dela. A relação com cada
 * outro membro sai das transferências do grupo (simplificadas ou não,
 * conforme o ajuste do grupo) — que sempre fecham com o saldo de cada um.
 *
 * Quem tem conta é a mesma pessoa em todos os grupos; quem não tem é um amigo
 * por grupo.
 */
export async function balancoDaPessoa(pessoaId: string) {
  const meus = await bd.membro.findMany({
    where: { pessoaId, saiuEm: null },
    include: { grupo: true },
    orderBy: { grupo: { criadoEm: "desc" } },
  });

  const grupos: {
    grupo: (typeof meus)[number]["grupo"];
    euId: string;
    meuSaldo: Saldo | undefined;
    transferencias: Transferencia[];
    membros: MembroVisto[];
    ultimaAtividade: Date | null;
    /** O grupo da minha lista que mostra o saldo somado, quando não é este. */
    somadoEm: string | null;
    /** "Méxikito + Puerto", se este grupo soma com outros. */
    conta: string | null;
  }[] = [];
  const amigos = new Map<string, Amigo>();
  const totalPorMoeda: Record<string, number> = {};

  const lidos = await Promise.all(
    meus.map((m) =>
      Promise.all([
        contaDoGrupo(m.grupo),
        bd.atividade.findFirst({ where: { grupoId: m.grupoId }, orderBy: { criadoEm: "desc" }, select: { criadoEm: true } }),
      ]),
    ),
  );
  for (const [i, m] of meus.entries()) {
    const [c, ultima] = lidos[i];
    const meuSaldo = c.saldos.find((s) => s.membroId === m.id);
    // Grupos que somam têm um saldo só: conta uma vez, no primeiro da lista.
    const primeiro = c.junta ? grupos.find((g) => c.grupos.some((x) => x.id === g.grupo.id)) : undefined;
    grupos.push({
      grupo: m.grupo,
      euId: m.id,
      meuSaldo,
      transferencias: c.transferencias,
      membros: c.membros,
      ultimaAtividade: ultima?.criadoEm ?? null,
      somadoEm: primeiro?.grupo.nome ?? null,
      conta: c.junta ? nomeDaConta(c, m.grupoId) : null,
    });
    if (primeiro) continue;
    const moeda = m.grupo.moedaBase;
    if (meuSaldo?.liquido) totalPorMoeda[moeda] = (totalPorMoeda[moeda] ?? 0) + meuSaldo.liquido;

    for (const t of c.transferencias) {
      if (t.deId !== m.id && t.paraId !== m.id) continue;
      const outroId = t.deId === m.id ? t.paraId : t.deId;
      const valor = t.deId === m.id ? -t.valor : t.valor;
      const outro = c.membros.find((x) => x.id === outroId);
      if (!outro) continue;
      const chave = outro.pessoaId ? `p_${outro.pessoaId}` : `m_${outro.id}`;
      const a = amigos.get(chave) ?? {
        chave,
        nome: outro.nome,
        cor: outro.cor,
        foto: outro.foto,
        pessoaId: outro.pessoaId,
        porMoeda: {},
        porGrupo: [],
      };
      a.porMoeda[moeda] = (a.porMoeda[moeda] ?? 0) + valor;
      const par = c.par(m.id, outro.id);
      a.porGrupo.push({ grupoId: par?.grupoId ?? m.grupoId, grupoNome: nomeDaConta(c, m.grupoId), tipo: m.grupo.tipo, moeda, valor, membroId: par?.paraId ?? outro.id });
      amigos.set(chave, a);
    }
  }

  // Quem divide grupo comigo e está quite também aparece em Amigos.
  for (const g of grupos) {
    if (g.somadoEm) continue;
    for (const o of g.membros) {
      if (o.id === g.euId || o.saiu) continue;
      const chave = o.pessoaId ? `p_${o.pessoaId}` : `m_${o.id}`;
      if (!amigos.has(chave)) {
        amigos.set(chave, { chave, nome: o.nome, cor: o.cor, foto: o.foto, pessoaId: o.pessoaId, porMoeda: {}, porGrupo: [] });
      }
    }
  }

  return { grupos, amigos: [...amigos.values()], totalPorMoeda };
}

/** Quantas atividades dos meus grupos aconteceram depois da última vez que olhei (e não fui eu). */
export async function atividadesNovas(pessoaId: string, vistaEm: Date | null): Promise<number> {
  const meus = await bd.membro.findMany({ where: { pessoaId, saiuEm: null }, select: { id: true, grupoId: true } });
  if (!meus.length) return 0;
  return bd.atividade.count({
    where: {
      grupoId: { in: meus.map((m) => m.grupoId) },
      ...(vistaEm ? { criadoEm: { gt: vistaEm } } : {}),
      OR: [{ autorId: null }, { autorId: { notIn: meus.map((m) => m.id) } }],
    },
  });
}
