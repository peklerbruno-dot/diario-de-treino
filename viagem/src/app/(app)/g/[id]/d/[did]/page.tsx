import Link from "next/link";
import { notFound } from "next/navigation";
import { bd } from "@/lib/bd";
import { exigirMembro } from "@/lib/auth";
import { membrosDoGrupo } from "@/lib/grupos";
import { haQuanto, porExtenso } from "@/lib/datas";
import { formatar, formatarCambio } from "@/lib/dinheiro";
import { efeitos, infoCategoriaDeDespesa, naBase, pagamentoDisfarcado } from "@/lib/contas";
import { primeiroNome } from "@/lib/cores";
import { apagarComentario, apagarDespesa, pararRecorrencia, restaurarDespesa } from "@/acoes/despesas";
import { virarAcerto } from "@/acoes/acertos";
import { FREQUENCIAS } from "@/lib/recorrencia";
import { Aviso, Avatar, Cabecalho, Pagina, Secao, Selo } from "@/componentes/pecas";
import { NovoComentario } from "@/componentes/comentarios";

export default async function Despesa({ params }: { params: Promise<{ id: string; did: string }> }) {
  const { id, did } = await params;
  const { eu, grupo } = await exigirMembro(id);
  const [d, membros, historico] = await Promise.all([
    bd.despesa.findFirst({
      where: { id: did, grupoId: id },
      include: {
        pagadores: true,
        partes: true,
        recibo: { select: { despesaId: true } },
        comentarios: { where: { apagadoEm: null }, orderBy: { criadoEm: "asc" } },
      },
    }),
    membrosDoGrupo(id),
    bd.atividade.findMany({ where: { grupoId: id, despesaId: did }, orderBy: { criadoEm: "desc" }, take: 20 }),
  ]);
  if (!d) notFound();
  const recorrencia = d.recorrenciaId ? await bd.recorrencia.findFirst({ where: { id: d.recorrenciaId, grupoId: id } }) : null;
  const m = (mid: string | null) => membros.find((x) => x.id === mid);
  const nome = (mid: string | null) => (mid === eu.id ? "Você" : primeiroNome(m(mid)?.nome ?? "Alguém"));
  const cat = infoCategoriaDeDespesa(d.categoria);
  const ef = efeitos(d);
  const disfarce = d.apagadoEm || d.recorrenciaId ? null : pagamentoDisfarcado(d);
  const total = naBase(d).total;
  const base = grupo.moedaBase;

  return (
    <Pagina abas>
      <Cabecalho titulo="" voltar={`/g/${id}`} acao={!d.apagadoEm && <Link href={`/g/${id}/d/${d.id}/editar`} className="botao-suave mt-1">Editar</Link>} />

      {d.apagadoEm && (
        <form action={restaurarDespesa} className="mb-4">
          <input type="hidden" name="grupoId" value={id} />
          <input type="hidden" name="despesaId" value={d.id} />
          <Aviso tom="atencao">
            Esta despesa foi apagada e não conta nos saldos.{" "}
            <button className="font-semibold underline">Devolver</button>
          </Aviso>
        </form>
      )}

      <section className="flex items-start gap-4">
        <Selo emoji={cat.emoji} tamanho={64} />
        <div className="min-w-0 flex-1">
          <h1 className="font-titulo text-[24px] font-bold leading-tight">{d.descricao}</h1>
          <p className="numero mt-1 font-titulo text-[32px] font-bold leading-none">{formatar(d.valor, d.moeda)}</p>
          {d.moeda !== base && <p className="numero mt-1 text-[14px] text-fosco">≈ {formatar(total, base)} (1 {d.moeda} = {formatarCambio(d.cambio)} {base})</p>}
          <p className="mt-2 text-[14px] text-fosco">
            {cat.nome} · {porExtenso(d.data)}
            <br />
            Lançada por {nome(d.criadoPorId).toLowerCase() === "você" ? "você" : nome(d.criadoPorId)} {haQuanto(d.criadoEm)}
            {d.atualizadoEm && ` · editada ${haQuanto(d.atualizadoEm)}`}
          </p>
        </div>
      </section>

      {recorrencia && (
        <form action={pararRecorrencia} className="mt-4 flex items-center justify-between gap-3 rounded-folha bg-realce-fraco px-4 py-2 text-[15px]">
          <input type="hidden" name="grupoId" value={id} />
          <input type="hidden" name="recorrenciaId" value={recorrencia.id} />
          <span>🔁 {FREQUENCIAS.find((f) => f.valor === recorrencia.frequencia)?.nome}{recorrencia.ativa ? ` · próxima em ${porExtenso(recorrencia.proxima)}` : " · pausada"}</span>
          <button className="min-h-[44px] font-semibold text-realce">{recorrencia.ativa ? "Parar" : "Retomar"}</button>
        </form>
      )}

      <Secao titulo="Quem pagou e a parte de cada um">
        <ul className="cartao divide-y divide-linha">
          {membros
            .filter((x) => ef[x.id] !== undefined)
            .map((x) => {
              const pagou = d.pagadores.find((p) => p.membroId === x.id)?.valor ?? 0;
              const parte = d.partes.find((p) => p.membroId === x.id)?.valor ?? 0;
              return (
                <li key={x.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
                  <Avatar nome={x.nome} cor={x.cor} foto={x.foto} />
                  <span className="min-w-0 flex-1 text-[15px]">
                    <span className="block font-medium">{nome(x.id)}</span>
                    <span className="numero block text-[13px] text-fosco">
                      {pagou > 0 ? `pagou ${formatar(pagou, d.moeda)}` : "não pagou nada aqui"}
                    </span>
                  </span>
                  <span className="text-right text-[12px] leading-tight text-fosco">
                    {parte > 0 ? <>parte<br /><strong className="numero text-[15px] text-tinta">{formatar(parte, d.moeda)}</strong></> : "fora da divisão"}
                  </span>
                </li>
              );
            })}
        </ul>
        <p className="mt-2 px-1 text-[13px] text-fosco">Dividida {({ igual: "igualmente", exato: "por valores", porcentagem: "por porcentagem", cotas: "por cotas" } as Record<string, string>)[d.modo] ?? "igualmente"}.</p>
      </Secao>

      {disfarce && (
        <form action={virarAcerto} className="mt-4 rounded-folha bg-realce-fraco p-4 text-[15px]">
          <input type="hidden" name="grupoId" value={id} />
          <input type="hidden" name="despesaId" value={d.id} />
          <p>
            <strong>Foi um gasto mesmo?</strong> Se {disfarce.deId === eu.id ? "você só estava" : `${nome(disfarce.deId)} só estava`} pagando o que devia a {disfarce.paraId === eu.id ? "você" : nome(disfarce.paraId)}, marque como pagamento. Os saldos não mudam.
          </p>
          <button className="botao mt-3 min-h-[44px] px-4 text-[15px]">Foi um pagamento</button>
        </form>
      )}

      {d.notas && (
        <Secao titulo="Notas">
          <p className="cartao whitespace-pre-line p-4 text-[15px]">{d.notas}</p>
        </Secao>
      )}

      {d.recibo && (
        <Secao titulo="Recibo">
          <a href={`/api/g/${id}/recibo/${d.id}`} target="_blank" rel="noreferrer" className="cartao block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/g/${id}/recibo/${d.id}`} alt={`Recibo de ${d.descricao}`} className="max-h-[420px] w-full object-contain" />
          </a>
        </Secao>
      )}

      <Secao titulo={`Comentários${d.comentarios.length ? ` · ${d.comentarios.length}` : ""}`}>
        <div className="cartao overflow-hidden">
          {d.comentarios.length > 0 && (
            <ul className="divide-y divide-linha">
              {d.comentarios.map((c) => {
                const autor = m(c.membroId);
                return (
                  <li key={c.id} className="flex gap-3 px-4 py-3">
                    <Avatar nome={autor?.nome ?? "?"} cor={autor?.cor ?? "#999"} foto={autor?.foto} tamanho={32} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-fosco"><strong className="text-tinta">{nome(c.membroId)}</strong> · {haQuanto(c.criadoEm)}</p>
                      <p className="whitespace-pre-line text-[15px]">{c.texto}</p>
                    </div>
                    {c.membroId === eu.id && (
                      <form action={apagarComentario}>
                        <input type="hidden" name="grupoId" value={id} />
                        <input type="hidden" name="despesaId" value={d.id} />
                        <input type="hidden" name="comentarioId" value={c.id} />
                        <button aria-label="Apagar comentário" className="h-11 w-11 text-fosco">×</button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className={d.comentarios.length ? "border-t border-linha" : ""}>
            <NovoComentario grupoId={id} despesaId={d.id} />
          </div>
        </div>
      </Secao>

      {historico.length > 0 && (
        <Secao titulo="Histórico">
          <ul className="space-y-2 px-1 text-[14px] text-fosco">
            {historico.map((h) => (
              <li key={h.id}>
                {h.texto} <span className="whitespace-nowrap">· {haQuanto(h.criadoEm)}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {!d.apagadoEm && (
        <form action={apagarDespesa} className="mt-8 text-center">
          <input type="hidden" name="grupoId" value={id} />
          <input type="hidden" name="despesaId" value={d.id} />
          <button className="min-h-[44px] px-4 text-[15px] font-semibold text-vermelho">Apagar despesa</button>
        </form>
      )}
    </Pagina>
  );
}
