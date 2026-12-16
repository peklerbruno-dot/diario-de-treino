import Link from "next/link";
import { exigirPessoa } from "@/lib/auth";
import { balancoDaPessoa } from "@/lib/grupos";
import { formatar } from "@/lib/dinheiro";
import { infoTipo, primeiroNome } from "@/lib/cores";
import { haQuanto, periodo } from "@/lib/datas";
import { Pagina, Relacao, Selo, Vazio } from "@/componentes/pecas";

export const metadata = { title: "Grupos" };

export default async function Grupos({ searchParams }: { searchParams: Promise<{ arquivados?: string }> }) {
  const { arquivados } = await searchParams;
  const pessoa = await exigirPessoa();
  const { grupos, totalPorMoeda } = await balancoDaPessoa(pessoa.id);

  const visiveis = grupos.filter((g) => g.grupo.tipo !== "dupla");
  const ativos = visiveis.filter((g) => !g.grupo.arquivadoEm);
  const guardados = visiveis.filter((g) => g.grupo.arquivadoEm);
  const lista = (arquivados ? guardados : ativos).sort(
    (a, b) =>
      Number(Boolean(b.meuSaldo?.liquido)) - Number(Boolean(a.meuSaldo?.liquido)) ||
      (b.ultimaAtividade?.getTime() ?? 0) - (a.ultimaAtividade?.getTime() ?? 0),
  );
  const moedas = Object.entries(totalPorMoeda).filter(([, v]) => v !== 0);

  return (
    <Pagina abas>
      <header className="topo-seguro mb-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-[15px] text-fosco">Olá, {primeiroNome(pessoa.nome)}</p>
          <h1 className="font-titulo text-[30px] font-bold tracking-tight">Grupos</h1>
        </div>
        <Link href="/grupos/novo" className="botao-suave">
          <span aria-hidden>＋</span> Novo grupo
        </Link>
      </header>

      <section className="cartao overflow-hidden" aria-label="Seu saldo geral">
        <div className="bg-gradient-to-br from-realce to-[#115e59] px-5 py-5 text-white dark:from-[#134e4a] dark:to-[#0b2b28]">
          <p className="text-[14px] font-medium text-white/80">No geral</p>
          {moedas.length === 0 ? (
            <p className="mt-1 font-titulo text-[26px] font-bold">Tudo quite ✨</p>
          ) : (
            moedas.map(([moeda, v]) => (
              <p key={moeda} className="mt-1 font-titulo text-[26px] font-bold leading-snug">
                {v > 0 ? "Te devem " : "Você deve "}
                <span className="numero">{formatar(Math.abs(v), moeda)}</span>
              </p>
            ))
          )}
        </div>
        <Link href="/amigos" className="flex items-center justify-between px-5 py-3.5 text-[15px] font-semibold text-realce">
          Ver com quem <span aria-hidden>→</span>
        </Link>
      </section>

      <div className="mt-6 space-y-3">
        {lista.length === 0 ? (
          arquivados ? (
            <Vazio emoji="🗄️" titulo="Nenhum grupo arquivado" />
          ) : (
            <Vazio emoji="👋" titulo="Nenhum grupo ainda">
              Crie o primeiro — a viagem, a casa, o casal — e chame a turma pelo link.
              <div className="mt-4">
                <Link href="/grupos/novo" className="botao">Criar grupo</Link>
              </div>
            </Vazio>
          )
        ) : (
          lista.map(({ grupo, euId, meuSaldo, transferencias, membros, ultimaAtividade }) => {
            const tipo = infoTipo(grupo.tipo);
            const nome = (id: string) => primeiroNome(membros.find((m) => m.id === id)?.nome ?? "?");
            const minhas = transferencias.filter((t) => t.deId === euId || t.paraId === euId).slice(0, 3);
            return (
              <Link key={grupo.id} href={`/g/${grupo.id}`} className="cartao flex items-start gap-3.5 p-4 active:scale-[0.99]">
                <Selo emoji={tipo.emoji} cor={tipo.cor} tamanho={52} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-semibold">{grupo.nome}</p>
                  {minhas.length === 0 ? (
                    <p className="text-[14px] text-fosco">
                      {grupo.inicio && grupo.fim ? periodo(grupo.inicio, grupo.fim) : `${membros.filter((m) => !m.saiu).length} pessoas`}
                      {ultimaAtividade && ` · ${haQuanto(ultimaAtividade)}`}
                    </p>
                  ) : (
                    <ul className="mt-0.5 space-y-0.5 text-[14px]">
                      {minhas.map((t, i) => (
                        <li key={i} className={t.paraId === euId ? "text-verde" : "text-laranja"}>
                          {t.paraId === euId
                            ? `${nome(t.deId)} te deve ${formatar(t.valor, grupo.moedaBase)}`
                            : `Você deve ${formatar(t.valor, grupo.moedaBase)} a ${nome(t.paraId)}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <Relacao valor={meuSaldo?.liquido ?? 0} moeda={grupo.moedaBase} tamanho="pequeno" rotulos={{ positivo: "te devem", negativo: "você deve", zero: "quite" }} />
              </Link>
            );
          })
        )}
      </div>

      {(guardados.length > 0 || arquivados) && (
        <p className="mt-6 text-center">
          <Link href={arquivados ? "/" : "/?arquivados=1"} className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-realce">
            {arquivados ? "← Voltar aos grupos" : `Ver arquivados (${guardados.length})`}
          </Link>
        </p>
      )}
    </Pagina>
  );
}
