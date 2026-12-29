import Link from "next/link";
import { headers } from "next/headers";
import { bd } from "@/lib/bd";
import { exigirMembro } from "@/lib/auth";
import { membrosDoGrupo } from "@/lib/grupos";
import { origemDe } from "@/lib/google";
import { formatar } from "@/lib/dinheiro";
import { porExtenso } from "@/lib/datas";
import { FREQUENCIAS } from "@/lib/recorrencia";
import { primeiroNome } from "@/lib/cores";
import { adicionarMembro, alternarAdmin, arquivarGrupo, desvincularConta, pararDeSomar, renomearMembro, somarGrupos, trocarConvite } from "@/acoes/grupos";
import { pararRecorrencia } from "@/acoes/despesas";
import { Aviso, Avatar, Cabecalho, Pagina, Secao } from "@/componentes/pecas";
import { Compartilhar, Copiar } from "@/componentes/copiar";
import { FormularioDeGrupo } from "@/componentes/formulario-grupo";
import { LinkDeSenha } from "@/componentes/link-de-senha";
import { Juntar } from "@/componentes/juntar";
import { ApagarGrupo, FormularioDeCambio, ImportarSplitwise, SairOuRemover } from "@/componentes/ajustes-grupo";

export const metadata = { title: "Ajustes do grupo" };

export default async function Ajustes({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const { id } = await params;
  const { novo } = await searchParams;
  const { eu, grupo } = await exigirMembro(id);
  const [membros, recorrencias, somados, meusOutros] = await Promise.all([
    membrosDoGrupo(id),
    bd.recorrencia.findMany({ where: { grupoId: id }, orderBy: { criadoEm: "desc" } }),
    grupo.contaId ? bd.grupo.findMany({ where: { contaId: grupo.contaId, id: { not: id } }, select: { id: true, nome: true } }) : [],
    eu.admin && eu.pessoaId
      ? bd.grupo.findMany({
          where: { id: { not: id }, tipo: { not: "dupla" }, arquivadoEm: null, moedaBase: grupo.moedaBase, membros: { some: { pessoaId: eu.pessoaId, admin: true, saiuEm: null } } },
          select: { id: true, nome: true },
          orderBy: { criadoEm: "desc" },
        })
      : [],
  ]);
  const ativos = membros.filter((m) => !m.saiu);
  const convite = `${origemDe(await headers())}/convite/${grupo.convite}`;
  const dupla = grupo.tipo === "dupla";

  return (
    <Pagina abas>
      <Cabecalho titulo="Ajustes" voltar={`/g/${id}`} subtitulo={grupo.nome} />
      {novo && <Aviso tom="ok">Grupo criado! Agora chame a turma pelo link 👇</Aviso>}

      {!dupla && (
        <Secao titulo="Convite">
          <div className="cartao space-y-3 p-4">
            <p className="text-[15px] text-grafite">Quem abrir o link entra no grupo — com o Google ou criando conta. Quem você já pôs nas contas escolhe o próprio nome.</p>
            <Compartilhar texto={`Bora dividir as contas de “${grupo.nome}” no Racha:`} url={convite} />
            <div className="flex items-center gap-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(`Bora dividir as contas de “${grupo.nome}” no Racha: ${convite}`)}`} target="_blank" rel="noreferrer" className="botao-leve flex-1">
                WhatsApp
              </a>
              <Copiar valor={convite} rotulo="Copiar link" />
            </div>
            {eu.admin && (
              <form action={trocarConvite}>
                <input type="hidden" name="grupoId" value={id} />
                <button className="min-h-[44px] text-[14px] text-fosco">Trocar o link (o antigo para de funcionar)</button>
              </form>
            )}
          </div>
        </Secao>
      )}

      <div id="pessoas" className="scroll-mt-4" />
      <Secao titulo={`Pessoas (${ativos.length})`}>
        <ul className="cartao divide-y divide-linha">
          {ativos.map((m) => (
            <li key={m.id} className="px-4 py-3">
              <details>
                <summary className="flex min-h-[48px] cursor-pointer items-center gap-3">
                  <Avatar nome={m.nome} cor={m.cor} foto={m.foto} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{m.nome}{m.id === eu.id && " (você)"}</span>
                    <span className="block text-[13px] text-fosco">
                      {m.admin ? "administra" : m.pessoaId ? "tem conta" : "sem conta — entra pelo convite"}
                      {m.pix && " · Pix cadastrado"}
                    </span>
                  </span>
                  <span className="text-fosco" aria-hidden>⋯</span>
                </summary>
                <div className="mt-2 space-y-2 pl-12">
                  {(!m.pessoaId || eu.admin) && (
                    <form action={renomearMembro} className="flex gap-2">
                      <input type="hidden" name="grupoId" value={id} />
                      <input type="hidden" name="membroId" value={m.id} />
                      <input name="nome" defaultValue={m.nome} className="campo flex-1 py-2" aria-label="Nome" />
                      <button className="botao-leve min-h-[44px]">Salvar</button>
                    </form>
                  )}
                  <div className="flex flex-wrap gap-x-4">
                    {eu.admin && m.id !== eu.id && m.pessoaId && (
                      <>
                        <LinkDeSenha grupoId={id} membroId={m.id} nome={primeiroNome(m.nome)} />
                        <form action={alternarAdmin}>
                          <input type="hidden" name="grupoId" value={id} />
                          <input type="hidden" name="membroId" value={m.id} />
                          <button className="min-h-[44px] text-[14px] font-semibold text-realce">{m.admin ? "Tirar de admin" : "Tornar admin"}</button>
                        </form>
                        {!dupla && (
                          <form action={desvincularConta}>
                            <input type="hidden" name="grupoId" value={id} />
                            <input type="hidden" name="membroId" value={m.id} />
                            <button className="min-h-[44px] text-[14px] font-semibold text-realce">Soltar a conta</button>
                          </form>
                        )}
                      </>
                    )}
                    {eu.admin && !m.pessoaId && !dupla && (
                      <Juntar grupoId={id} membroId={m.id} nome={m.nome} outros={ativos.filter((o) => o.id !== m.id).map((o) => ({ id: o.id, nome: o.id === eu.id ? `${o.nome} (você)` : o.nome }))} />
                    )}
                    {!dupla && (m.id === eu.id || eu.admin) && (
                      <SairOuRemover grupoId={id} membroId={m.id} rotulo={m.id === eu.id ? "Sair do grupo" : `Tirar ${primeiroNome(m.nome)}`} />
                    )}
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
        {!dupla && (
          <>
            <form action={adicionarMembro} className="mt-3 flex gap-2">
              <input type="hidden" name="grupoId" value={id} />
              <input name="nome" required minLength={2} className="campo flex-1" placeholder="Pôr alguém sem conta" aria-label="Nome" />
              <button className="botao">Pôr</button>
            </form>
            <p className="mt-1.5 px-1 text-[13px] text-fosco">Entra nas divisões do mesmo jeito. Quando a pessoa abrir o convite, escolhe esse nome e herda tudo.</p>
          </>
        )}
      </Secao>

      {eu.admin && (
        <Secao titulo="Grupo">
          <div className="cartao p-4">
            <FormularioDeGrupo grupo={grupo} />
          </div>
        </Secao>
      )}

      {!dupla && eu.admin && (somados.length > 0 || meusOutros.length > 0) && (
        <Secao titulo="Somar com outro grupo">
          <div id="somar" className="cartao scroll-mt-4 space-y-3 p-4">
            {somados.length > 0 ? (
              <>
                <p className="text-[15px]">O saldo daqui soma com <strong>{somados.map((g) => g.nome).join(" e ")}</strong>. Um acerto só.</p>
                <form action={pararDeSomar}>
                  <input type="hidden" name="grupoId" value={id} />
                  <button className="botao-leve w-full">Parar de somar</button>
                </form>
                <p className="text-[13px] text-fosco">Pagamentos já feitos ficam no grupo em que entraram.</p>
              </>
            ) : (
              <>
                <p className="text-[15px] text-grafite">As despesas ficam separadas, mas o acerto é um só. Todos dos dois grupos veem o saldo somado.</p>
                {meusOutros.map((g) => (
                  <form key={g.id} action={somarGrupos}>
                    <input type="hidden" name="grupoId" value={id} />
                    <input type="hidden" name="outroId" value={g.id} />
                    <button className="botao-leve w-full">Somar com {g.nome}</button>
                  </form>
                ))}
              </>
            )}
          </div>
        </Secao>
      )}

      <Secao titulo="Câmbio do grupo">
        <div id="cambio" className="cartao scroll-mt-4 p-4">
          <FormularioDeCambio grupoId={id} moedaBase={grupo.moedaBase} cambios={(grupo.cambios as Record<string, number>) ?? {}} />
        </div>
      </Secao>

      {!dupla && (
        <Link href={`/g/${id}/amigo-oculto`} className="cartao mt-7 flex min-h-[60px] items-center gap-3 px-4 font-semibold">
          <span className="text-[22px]" aria-hidden>🎁</span>
          <span className="flex-1">Amigo oculto</span>
          <span className="text-fosco" aria-hidden>›</span>
        </Link>
      )}

      {recorrencias.length > 0 && (
        <Secao titulo="Despesas que se repetem">
          <ul className="cartao divide-y divide-linha">
            {recorrencias.map((r) => (
              <li key={r.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
                <span aria-hidden>🔁</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{r.descricao} · <span className="numero">{formatar(r.valor, r.moeda)}</span></span>
                  <span className="block text-[13px] text-fosco">
                    {FREQUENCIAS.find((f) => f.valor === r.frequencia)?.nome}
                    {r.ativa ? ` · próxima ${porExtenso(r.proxima)}` : " · pausada"}
                  </span>
                </span>
                <form action={pararRecorrencia}>
                  <input type="hidden" name="grupoId" value={id} />
                  <input type="hidden" name="recorrenciaId" value={r.id} />
                  <button className="min-h-[44px] text-[14px] font-semibold text-realce">{r.ativa ? "Pausar" : "Retomar"}</button>
                </form>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <Secao titulo="Planilhas">
        <div className="cartao space-y-4 p-4">
          <a href={`/api/g/${id}/planilha`} className="botao-leve w-full">⬇️ Baixar planilha (Excel / Google Planilhas)</a>
          {eu.admin && !dupla && <ImportarSplitwise grupoId={id} membros={ativos.map((m) => ({ id: m.id, nome: m.nome, eu: m.id === eu.id }))} />}
        </div>
      </Secao>

      {eu.admin && !dupla && (
        <Secao titulo="Zona de perigo">
          <div className="cartao space-y-4 p-4">
            <form action={arquivarGrupo}>
              <input type="hidden" name="grupoId" value={id} />
              <button className="botao-leve w-full">{grupo.arquivadoEm ? "Desarquivar o grupo" : "Arquivar o grupo (some da lista, nada se perde)"}</button>
            </form>
            <details>
              <summary className="min-h-[44px] cursor-pointer py-2 text-center text-[15px] font-semibold text-vermelho">Apagar o grupo…</summary>
              <div className="mt-2">
                <ApagarGrupo grupoId={id} nome={grupo.nome} />
              </div>
            </details>
          </div>
        </Secao>
      )}
    </Pagina>
  );
}
