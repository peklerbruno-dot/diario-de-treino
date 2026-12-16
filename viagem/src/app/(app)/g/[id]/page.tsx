import Link from "next/link";
import { bd } from "@/lib/bd";
import { exigirMembro } from "@/lib/auth";
import { contasDoGrupo } from "@/lib/grupos";
import { diaEMes, mesPorExtenso } from "@/lib/datas";
import { formatar } from "@/lib/dinheiro";
import { infoCategoriaDeDespesa } from "@/lib/contas";
import { primeiroNome } from "@/lib/cores";
import { restaurarDespesa } from "@/acoes/despesas";
import { Aviso, Pagina, Selo, Vazio } from "@/componentes/pecas";
import { TopoDoGrupo } from "@/componentes/topo-grupo";

export default async function Grupo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; nova?: string; apagada?: string; acerto?: string }>;
}) {
  const { id } = await params;
  const { q = "", nova, apagada, acerto } = await searchParams;
  const { eu, grupo } = await exigirMembro(id);
  const c = await contasDoGrupo(id, grupo.simplificar);
  const base = grupo.moedaBase;
  const nome = (mid: string) => (mid === eu.id ? "Você" : primeiroNome(c.membros.find((m) => m.id === mid)?.nome ?? "?"));
  const meu = c.saldos.find((s) => s.membroId === eu.id);
  const minhas = c.transferencias.filter((t) => t.deId === eu.id || t.paraId === eu.id);
  const apagadaInfo = apagada ? await bd.despesa.findFirst({ where: { id: apagada, grupoId: id, apagadoEm: { not: null } }, select: { id: true, descricao: true } }) : null;

  const termo = q.trim().toLowerCase();
  type Linha =
    | { tipo: "despesa"; data: string; t: number; d: (typeof c.despesas)[number] }
    | { tipo: "acerto"; data: string; t: number; p: (typeof c.pagamentos)[number] };
  const linhas: Linha[] = [
    ...c.despesas
      .filter((d) => !termo || `${d.descricao} ${d.notas}`.toLowerCase().includes(termo))
      .map((d) => ({ tipo: "despesa" as const, data: d.data, t: d.criadoEm.getTime(), d })),
    ...(termo ? [] : c.pagamentos.map((p) => ({ tipo: "acerto" as const, data: p.data, t: p.criadoEm.getTime(), p }))),
  ].sort((a, b) => b.data.localeCompare(a.data) || b.t - a.t);
  const meses = new Map<string, Linha[]>();
  for (const l of linhas) {
    const m = l.data.slice(0, 7);
    meses.set(m, [...(meses.get(m) ?? []), l]);
  }

  return (
    <Pagina abas>
      <TopoDoGrupo grupo={grupo} membros={c.membros} />

      {nova && <div className="mb-3"><Aviso tom="ok">Despesa lançada ✓ — quem está nela foi avisado.</Aviso></div>}
      {acerto && <div className="mb-3"><Aviso tom="ok">Acerto registrado ✓</Aviso></div>}
      {apagadaInfo && (
        <form action={restaurarDespesa} className="mb-3 flex items-center justify-between gap-3 rounded-folha bg-linha px-4 py-2.5 text-[15px]">
          <input type="hidden" name="grupoId" value={id} />
          <input type="hidden" name="despesaId" value={apagadaInfo.id} />
          <span>“{apagadaInfo.descricao}” foi apagada.</span>
          <button className="min-h-[44px] font-semibold text-realce">Desfazer</button>
        </form>
      )}

      <section className="cartao p-5" aria-label="Seu saldo neste grupo">
        {!meu || meu.liquido === 0 ? (
          <p className="font-titulo text-[22px] font-bold">Você está quite ✨</p>
        ) : (
          <p className="font-titulo text-[22px] font-bold leading-snug">
            {meu.liquido > 0 ? <span className="text-verde">Te devem </span> : <span className="text-laranja">Você deve </span>}
            <span className={`numero ${meu.liquido > 0 ? "text-verde" : "text-laranja"}`}>{formatar(Math.abs(meu.liquido), base)}</span>
          </p>
        )}
        {minhas.length > 0 && (
          <ul className="mt-2 space-y-1 text-[15px]">
            {minhas.map((t, i) => (
              <li key={i} className="text-grafite">
                {t.paraId === eu.id ? (
                  <>{nome(t.deId)} te deve <strong className="numero text-verde">{formatar(t.valor, base)}</strong></>
                ) : (
                  <>Você deve <strong className="numero text-laranja">{formatar(t.valor, base)}</strong> a {nome(t.paraId)}</>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Link href={`/g/${id}/acertar`} className="botao min-h-[44px] px-2 text-[15px]">Acertar</Link>
          <Link href={`/g/${id}/saldos`} className="botao-leve min-h-[44px] px-2 text-[15px]">Saldos</Link>
          <Link href={`/g/${id}/graficos`} className="botao-leve min-h-[44px] px-2 text-[15px]">Gráficos</Link>
        </div>
      </section>

      {(c.despesas.length > 6 || termo) && (
        <form className="mt-5" role="search">
          <input type="search" name="q" defaultValue={q} placeholder="Buscar despesa" aria-label="Buscar despesa" className="campo" />
        </form>
      )}

      {linhas.length === 0 ? (
        <div className="mt-5">
          {termo ? (
            <Vazio emoji="🔎" titulo="Nada com esse nome" />
          ) : (
            <Vazio emoji="🧾" titulo="Nenhuma despesa ainda">
              Toque em <strong>+ Despesa</strong> para lançar a primeira. Quem estiver nela recebe um aviso.
            </Vazio>
          )}
        </div>
      ) : (
        [...meses.entries()].map(([mes, itens]) => (
          <section key={mes} className="mt-6">
            <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wider text-fosco">{mesPorExtenso(mes)}</h2>
            <ul className="cartao divide-y divide-linha overflow-hidden">
              {itens.map((l) => {
                const dm = diaEMes(l.data);
                const data = (
                  <span className="w-9 shrink-0 text-center leading-none text-fosco">
                    <span className="block text-[11px] font-semibold uppercase">{dm.mes}</span>
                    <span className="numero block text-[18px] font-semibold text-grafite">{dm.dia}</span>
                  </span>
                );
                if (l.tipo === "acerto") {
                  const p = l.p;
                  const comigo = p.deId === eu.id ? "pagou" : p.paraId === eu.id ? "recebeu" : null;
                  return (
                    <li key={p.id}>
                      <Link href={`/g/${id}/saldos#acerto-${p.id}`} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
                        {data}
                        <Selo emoji="🤝" tamanho={40} />
                        <span className="min-w-0 flex-1 text-[15px] text-grafite">
                          {nome(p.deId)} pagou {p.paraId === eu.id ? "você" : nome(p.paraId)}
                        </span>
                        <span className={`numero text-right text-[14px] font-semibold ${comigo === "recebeu" ? "text-verde" : comigo === "pagou" ? "text-laranja" : "text-fosco"}`}>
                          {formatar(p.valor, base)}
                        </span>
                      </Link>
                    </li>
                  );
                }
                const d = l.d;
                const cat = infoCategoriaDeDespesa(d.categoria);
                const meuEfeito = d.efeitos[eu.id] ?? 0;
                const quemPagou = d.pagadores.length > 1 ? `${d.pagadores.length} pessoas pagaram` : `${nome(d.pagadores[0]?.membroId ?? "")} pagou`;
                return (
                  <li key={d.id}>
                    <Link href={`/g/${id}/d/${d.id}`} className="flex min-h-[68px] items-center gap-3 px-4 py-3">
                      {data}
                      <Selo emoji={cat.emoji} tamanho={40} />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block font-semibold leading-snug">
                          {d.descricao}
                          {d.recorrenciaId && <span className="ml-1 text-fosco" title="Repete">🔁</span>}
                          {d.recibo && <span className="ml-1 text-fosco" title="Tem recibo">📎</span>}
                          {d._count.comentarios > 0 && <span className="ml-1 text-[13px] font-normal text-fosco">💬{d._count.comentarios}</span>}
                        </span>
                        <span className="block text-[13px] leading-snug text-fosco">
                          {quemPagou} <span className="numero whitespace-nowrap">{formatar(d.valor, d.moeda)}</span>
                        </span>
                      </span>
                      <span className="text-right text-[12px] leading-tight">
                        {meuEfeito > 0 ? (
                          <span className="text-verde">você emprestou<br /><strong className="numero text-[15px]">{formatar(meuEfeito, base)}</strong></span>
                        ) : meuEfeito < 0 ? (
                          <span className="text-laranja">você deve<br /><strong className="numero text-[15px]">{formatar(-meuEfeito, base)}</strong></span>
                        ) : (
                          <span className="text-fosco">não envolve<br />você</span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </Pagina>
  );
}
