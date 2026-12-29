import Link from "next/link";
import { bd } from "@/lib/bd";
import { abrirGrupo, nomeDaConta } from "@/lib/grupos";
import { mesPorExtenso } from "@/lib/datas";
import { formatar } from "@/lib/dinheiro";
import { infoCategoriaDeDespesa, naBase } from "@/lib/contas";
import { primeiroNome } from "@/lib/cores";
import { restaurarDespesa } from "@/acoes/despesas";
import { Aviso, Pagina, Selo, Vazio } from "@/componentes/pecas";
import { BarraDoGrupo } from "@/componentes/topo-grupo";
import { AcoesDaComanda, Comanda } from "@/componentes/comanda";

export default async function Grupo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; nova?: string; apagada?: string; acerto?: string }>;
}) {
  const { id } = await params;
  const { q = "", nova, apagada, acerto } = await searchParams;
  const [{ eu, grupo, c, conta }, sorteio] = await Promise.all([
    abrirGrupo(id),
    bd.amigoOculto.findUnique({ where: { grupoId: id }, select: { pares: { select: { membroId: true, vistoEm: true } } } }),
  ]);
  const meuSorteio = sorteio?.pares.find((p) => p.membroId === eu.id);
  const base = grupo.moedaBase;
  const nome = (mid: string) => (mid === eu.id ? "Você" : primeiroNome(conta.membros.find((m) => m.id === mid)?.nome ?? "?"));
  const meu = conta.saldos.find((s) => s.membroId === eu.id);
  const minhas = conta.transferencias.filter((t) => t.deId === eu.id || t.paraId === eu.id);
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


      {nova && <div className="mb-3"><Aviso tom="ok">Lançado ✓</Aviso></div>}
            {apagadaInfo && (
        <form action={restaurarDespesa} className="mb-3 flex items-center justify-between gap-3 rounded-folha bg-linha px-4 py-2.5 text-[15px]">
          <input type="hidden" name="grupoId" value={id} />
          <input type="hidden" name="despesaId" value={apagadaInfo.id} />
          <span>“{apagadaInfo.descricao}” foi apagada.</span>
          <button className="min-h-[44px] font-semibold text-realce">Desfazer</button>
        </form>
      )}

      <Comanda
        topo={<BarraDoGrupo grupo={grupo} />}
        rotulo={conta.junta ? <span className="block pt-2">{nomeDaConta(conta, id)}</span> : null}
        valor={meu?.liquido ?? 0}
        moeda={base}
        carimbar={Boolean(acerto)}
        explicacao={linhas.length > 0 || termo ? `/g/${id}/conta` : undefined}
        linhas={minhas.map((t, i) => (
          <p key={i}>
            {t.paraId === eu.id ? (
              <>{nome(t.deId)} te paga <strong className="numero text-verde">{formatar(t.valor, base)}</strong></>
            ) : (
              <>Você paga <strong className="numero text-laranja">{formatar(t.valor, base)}</strong> a {nome(t.paraId)}</>
            )}
          </p>
        ))}
      >
        <AcoesDaComanda grupoId={id} />
      </Comanda>

      {meuSorteio && (
        <Link href={`/g/${id}/amigo-oculto`} className={`mt-5 flex min-h-[52px] items-center gap-3 rounded-cartao px-4 font-semibold ${meuSorteio.vistoEm ? "cartao" : "bg-realce text-realce-tinta"}`}>
          <span aria-hidden>🎁</span>
          <span className="flex-1">{meuSorteio.vistoEm ? "Amigo oculto" : "Veja quem você tirou"}</span>
          <span aria-hidden>›</span>
        </Link>
      )}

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
              Toque em <strong>+ Lançar</strong>.
            </Vazio>
          )}
        </div>
      ) : (
        [...meses.entries()].map(([mes, itens]) => (
          <section key={mes} className="mt-6">
            {meses.size > 1 && <h2 className="titulo mb-2 px-1 text-[17px] first-letter:uppercase">{mesPorExtenso(mes)}</h2>}
            <ul className="cartao divide-y divide-linha overflow-hidden">
              {itens.map((l) => {
                if (l.tipo === "acerto") {
                  const p = l.p;
                  const comigo = p.deId === eu.id ? "pagou" : p.paraId === eu.id ? "recebeu" : null;
                  return (
                    <li key={p.id}>
                      <Link href={`/g/${id}/saldos#acerto-${p.id}`} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
                        <Selo emoji="🤝" tamanho={40} />
                        <span className="min-w-0 flex-1 text-[15px] text-grafite">
                          {nome(p.deId)} pagou {p.paraId === eu.id ? "você" : nome(p.paraId)}
                        </span>
                        <span className={`numero text-right text-[14px] font-semibold ${comigo === "recebeu" ? "text-verde" : comigo === "pagou" ? "text-tinta" : "text-fosco"}`}>
                          {formatar(p.valor, base)}
                        </span>
                      </Link>
                    </li>
                  );
                }
                const d = l.d;
                const cat = infoCategoriaDeDespesa(d.categoria);
                const meuEfeito = d.efeitos[eu.id] ?? 0;
                const minhaParte = naBase(d).partes.find((p) => p.membroId === eu.id)?.valor ?? 0;
                const quemPagou = d.pagadores.length > 1 ? `${d.pagadores.length} pessoas pagaram` : `${nome(d.pagadores[0]?.membroId ?? "")} pagou`;
                return (
                  <li key={d.id}>
                    <Link href={`/g/${id}/d/${d.id}`} className="flex min-h-[68px] items-center gap-3 px-4 py-3">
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
                        ) : minhaParte > 0 ? (
                          <span className="text-fosco">sua parte<br /><strong className="numero text-[15px] text-tinta">{formatar(minhaParte, base)}</strong></span>
                        ) : (
                          <span className="text-fosco">você não<br />entrou</span>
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
