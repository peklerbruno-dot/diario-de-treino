import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { exigirPessoa } from "@/lib/auth";
import { balancoDaPessoa } from "@/lib/grupos";
import { formatar } from "@/lib/dinheiro";
import { infoTipo, primeiroNome } from "@/lib/cores";
import { codigoPix } from "@/lib/pix";
import { origemDe } from "@/lib/google";
import { despesaComAmigo } from "@/acoes/grupos";
import { Avatar, Pagina, Secao, Selo } from "@/componentes/pecas";
import { Lembrar } from "@/componentes/lembrar";

export default async function Amigo({ params }: { params: Promise<{ chave: string }> }) {
  const { chave } = await params;
  const pessoa = await exigirPessoa();
  const { amigos, grupos } = await balancoDaPessoa(pessoa.id);
  const a = amigos.find((x) => x.chave === chave);
  if (!a) notFound();
  const origem = origemDe(await headers());
  const valores = Object.entries(a.porMoeda).filter(([, v]) => v !== 0);
  const meuMembro = (grupoId: string) => grupos.find((g) => g.grupo.id === grupoId)?.euId ?? "";

  return (
    <Pagina abas>
      <header className="topo-seguro mb-5">
        <Link href="/amigos" aria-label="Voltar" className="-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-realce">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </Link>
        <div className="mt-2 flex flex-col items-center text-center">
          <Avatar nome={a.nome} cor={a.cor} foto={a.foto} tamanho={80} />
          <h1 className="mt-3 font-titulo text-[26px] font-bold">{a.nome}</h1>
          {valores.length === 0 ? (
            <p className="mt-1 text-[17px] text-fosco">Vocês estão quites ✨</p>
          ) : (
            valores.map(([moeda, v]) => (
              <p key={moeda} className={`mt-1 text-[19px] font-semibold ${v > 0 ? "text-verde" : "text-laranja"}`}>
                {v > 0 ? `${primeiroNome(a.nome)} te deve ` : `Você deve a ${primeiroNome(a.nome)} `}
                <span className="numero">{formatar(Math.abs(v), moeda)}</span>
              </p>
            ))
          )}
        </div>
      </header>

      {a.pessoaId && (
        <form action={despesaComAmigo}>
          <input type="hidden" name="pessoaId" value={a.pessoaId} />
          <button className="botao w-full">＋ Despesa só entre vocês</button>
        </form>
      )}

      {a.porGrupo.length > 0 && (
        <Secao titulo="Por grupo">
          <ul className="cartao divide-y divide-linha">
            {a.porGrupo.map((g) => {
              const t = infoTipo(g.tipo);
              const eu = meuMembro(g.grupoId);
              return (
                <li key={g.grupoId} className="px-4 py-3">
                  <Link href={`/g/${g.grupoId}`} className="flex min-h-[48px] items-center gap-3">
                    <Selo emoji={t.emoji} cor={t.cor} tamanho={40} />
                    <span className="min-w-0 flex-1 truncate font-medium">{g.tipo === "dupla" ? "Só vocês dois" : g.grupoNome}</span>
                    <span className={`numero text-right text-[14px] font-semibold ${g.valor > 0 ? "text-verde" : "text-laranja"}`}>
                      {g.valor > 0 ? "te deve" : "você deve"}
                      <br />
                      {formatar(Math.abs(g.valor), g.moeda)}
                    </span>
                  </Link>
                  <div className="mt-2 flex flex-wrap gap-2 pl-[52px]">
                    {g.valor < 0 ? (
                      <Link href={`/g/${g.grupoId}/acertar?de=${eu}&para=${g.membroId}&valor=${-g.valor}`} className="botao min-h-[40px] px-4 text-[14px]">Pagar</Link>
                    ) : (
                      <Lembrar
                        grupoId={g.grupoId}
                        devedorId={g.membroId}
                        devedorNome={primeiroNome(a.nome)}
                        valor={g.valor}
                        valorTexto={formatar(g.valor, g.moeda)}
                        grupoNome={g.grupoNome}
                        codigoPix={pessoa.pix && g.moeda === "BRL" ? codigoPix({ chave: pessoa.pix, nome: pessoa.nome, centavos: g.valor, descricao: g.grupoNome }) : null}
                        link={`${origem}/g/${g.grupoId}/acertar?de=${g.membroId}&para=${eu}&valor=${g.valor}`}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Secao>
      )}
    </Pagina>
  );
}
