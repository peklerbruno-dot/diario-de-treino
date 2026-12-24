import Link from "next/link";
import { headers } from "next/headers";
import { exigirMembro } from "@/lib/auth";
import { contasDoGrupo } from "@/lib/grupos";
import { formatar } from "@/lib/dinheiro";
import { curta } from "@/lib/datas";
import { primeiroNome } from "@/lib/cores";
import { codigoPix } from "@/lib/pix";
import { origemDe } from "@/lib/google";
import { alternarSimplificar } from "@/acoes/grupos";
import { apagarAcerto } from "@/acoes/acertos";
import { Avatar, Cabecalho, Pagina, Relacao, Secao } from "@/componentes/pecas";
import { BotaoConfirmar } from "@/componentes/confirmar";
import { PorQue } from "@/componentes/por-que";
import { Lembrar } from "@/componentes/lembrar";

export const metadata = { title: "Saldos" };

const METODOS: Record<string, string> = { pix: "Pix", dinheiro: "dinheiro", cartao: "cartão", outro: "outro" };

export default async function Saldos({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { eu, grupo, pessoa } = await exigirMembro(id);
  const c = await contasDoGrupo(id, grupo.simplificar);
  const base = grupo.moedaBase;
  const m = (mid: string) => c.membros.find((x) => x.id === mid);
  const nome = (mid: string) => (mid === eu.id ? "Você" : primeiroNome(m(mid)?.nome ?? "?"));
  const origem = origemDe(await headers());

  return (
    <Pagina abas>
      <Cabecalho titulo="Saldos" voltar={`/g/${id}`} subtitulo={grupo.nome} />

      <section className="cartao divide-y divide-linha" aria-label="Saldo de cada um">
        {c.saldos
          .filter((s) => !m(s.membroId)?.saiu || s.liquido !== 0)
          .sort((a, b) => b.liquido - a.liquido)
          .map((s) => {
            const x = m(s.membroId);
            return (
              <div key={s.membroId} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
                <Avatar nome={x?.nome ?? "?"} cor={x?.cor ?? "#999"} foto={x?.foto} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{nome(s.membroId)}</span>
                  <span className="numero block text-[13px] text-fosco"><span className="block whitespace-nowrap">pagou {formatar(s.pagou, base)}</span>
                    <span className="block whitespace-nowrap">consumiu {formatar(s.consumiu, base)}</span>
                  </span>
                </span>
                <Relacao valor={s.liquido} moeda={base} rotulos={{ positivo: "recebe do grupo", negativo: "deve ao grupo", zero: "quite" }} />
              </div>
            );
          })}
      </section>

      <Secao
        titulo="Quem paga quem"
        acao={
          <form action={alternarSimplificar}>
            <input type="hidden" name="grupoId" value={id} />
            <button className="flex min-h-[40px] items-center gap-2 text-[13px] font-semibold text-realce" aria-pressed={grupo.simplificar}>
              <span className={`relative inline-block h-5 w-9 rounded-full transition ${grupo.simplificar ? "bg-realce" : "bg-regua"}`} aria-hidden>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${grupo.simplificar ? "left-[18px]" : "left-0.5"}`} />
              </span>
              Simplificar
            </button>
          </form>
        }
      >
        {c.transferencias.length === 0 ? (
          <div className="cartao p-5 text-center text-[16px]">Ninguém deve nada 🎉</div>
        ) : (
          <ul className="cartao divide-y divide-linha">
            {c.transferencias.map((t, i) => {
              const devedor = m(t.deId);
              const credor = m(t.paraId);
              const souCredor = t.paraId === eu.id;
              const souDevedor = t.deId === eu.id;
              return (
                <li key={i} className={`px-4 py-3.5 ${souCredor || souDevedor ? "bg-realce-fraco" : ""}`}>
                  <div className="flex items-center gap-2.5">
                    <Avatar nome={devedor?.nome ?? "?"} cor={devedor?.cor ?? "#999"} foto={devedor?.foto} tamanho={30} />
                    <span className="text-fosco" aria-hidden>→</span>
                    <Avatar nome={credor?.nome ?? "?"} cor={credor?.cor ?? "#999"} foto={credor?.foto} tamanho={30} />
                    <span className="min-w-0 flex-1 text-[15px]">
                      <strong>{nome(t.deId)}</strong> paga <strong>{t.paraId === eu.id ? "você" : nome(t.paraId)}</strong>
                    </span>
                    <span className="numero font-bold">{formatar(t.valor, base)}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-[86px]">
                    {souDevedor && <Link href={`/g/${id}/acertar?de=${t.deId}&para=${t.paraId}&valor=${t.valor}`} className="botao min-h-[40px] px-4 text-[14px]">Pagar</Link>}
                    {souCredor && (
                      <Lembrar
                        grupoId={id}
                        devedorId={t.deId}
                        devedorNome={primeiroNome(devedor?.nome ?? "")}
                        valor={t.valor}
                        valorTexto={formatar(t.valor, base)}
                        grupoNome={grupo.nome}
                        codigoPix={pessoa.pix && base === "BRL" ? codigoPix({ chave: pessoa.pix, nome: pessoa.nome, centavos: t.valor, descricao: grupo.nome }) : null}
                        link={`${origem}/g/${id}/acertar?de=${t.deId}&para=${t.paraId}&valor=${t.valor}`}
                      />
                    )}
                    {!souCredor && !souDevedor && (
                      <Link href={`/g/${id}/acertar?de=${t.deId}&para=${t.paraId}&valor=${t.valor}`} className="text-[14px] font-semibold text-realce">Registrar pagamento</Link>
                    )}
                  </div>
                  <PorQue contas={c} transferencia={t} simplificado={grupo.simplificar} euId={eu.id} moeda={base} />
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 px-1 text-[13px] text-fosco">
          {grupo.simplificar
            ? c.transferencias.length < c.pares.length
              ? `Simplificado: ${c.transferencias.length} Pix em vez de ${c.pares.length}. Cada um paga e recebe o mesmo total. Só muda para quem vai o Pix.`
              : "Simplificado: poucas transferências para zerar todo mundo."
            : "Sem simplificar: cada dívida como ela nasceu, compensando as de mão dupla."}
        </p>
      </Secao>

      {c.pagamentos.length > 0 && (
        <Secao titulo="Pagamentos registrados">
          <ul className="cartao divide-y divide-linha">
            {c.pagamentos.map((p) => (
              <li key={p.id} id={`acerto-${p.id}`} className="flex min-h-[56px] scroll-mt-4 items-center gap-3 px-4 py-2.5">
                <span aria-hidden>🤝</span>
                <span className="min-w-0 flex-1 text-[15px]">
                  {nome(p.deId)} pagou {p.paraId === eu.id ? "você" : nome(p.paraId)}
                  <span className="block text-[13px] text-fosco">{curta(p.data)}{p.metodo && ` · ${METODOS[p.metodo] ?? p.metodo}`}{p.notas && ` · ${p.notas}`}</span>
                </span>
                <span className="numero font-semibold">{formatar(p.valor, base)}</span>
                <form action={apagarAcerto}>
                  <input type="hidden" name="grupoId" value={id} />
                  <input type="hidden" name="pagamentoId" value={p.id} />
                  <BotaoConfirmar rotulo="Desfazer pagamento" pergunta={`Desfazer o pagamento de ${formatar(p.valor, base)}? A dívida volta a contar.`} className="h-11 w-11 text-fosco">×</BotaoConfirmar>
                </form>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </Pagina>
  );
}
