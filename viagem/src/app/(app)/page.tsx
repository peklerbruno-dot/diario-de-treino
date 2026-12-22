import Link from "next/link";
import { exigirPessoa } from "@/lib/auth";
import { balancoDaPessoa } from "@/lib/grupos";
import { formatar } from "@/lib/dinheiro";
import { Comanda } from "@/componentes/comanda";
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
  
  return (
    <Pagina abas>
      <header className="topo-seguro mb-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-[15px] text-fosco">Olá, {primeiroNome(pessoa.nome)}</p>
          <h1 className="titulo text-[32px] leading-tight">Grupos</h1>
        </div>
        <Link href="/grupos/novo" className="botao-suave">
          Novo grupo
        </Link>
      </header>

      <Comanda rotulo="No geral, somando todos os grupos" valor={totalPorMoeda}>
        <Link href="/amigos" className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-realce underline decoration-regua underline-offset-4">
          Ver com quem
        </Link>
      </Comanda>

      <div className="mt-8">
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
          <ul className="cartao divide-y divide-linha overflow-hidden">{lista.map(({ grupo, euId, meuSaldo, transferencias, membros, ultimaAtividade }) => {
            const tipo = infoTipo(grupo.tipo);
            const nome = (id: string) => primeiroNome(membros.find((m) => m.id === id)?.nome ?? "?");
            const minhas = transferencias.filter((t) => t.deId === euId || t.paraId === euId).slice(0, 3);
            return (
              <li key={grupo.id}><Link href={`/g/${grupo.id}`} className="flex items-start gap-3.5 px-4 py-4 active:bg-linha">
                <Selo emoji={tipo.emoji} cor={tipo.cor} tamanho={46} />
                <div className="min-w-0 flex-1">
                  <p className="titulo truncate text-[18px]">{grupo.nome}</p>
                  {minhas.length === 0 ? (
                    <p className="text-[14px] text-fosco">
                      {grupo.inicio && grupo.fim ? periodo(grupo.inicio, grupo.fim) : `${membros.filter((m) => !m.saiu).length} pessoas`}
                      {ultimaAtividade && `, ${haQuanto(ultimaAtividade)}`}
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
              </Link></li>
            );
          })}</ul>
        )}
      </div>

      {(guardados.length > 0 || arquivados) && (
        <p className="mt-6 text-center">
          <Link href={arquivados ? "/" : "/?arquivados=1"} className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-realce">
            {arquivados ? "Voltar aos grupos" : `Ver arquivados (${guardados.length})`}
          </Link>
        </p>
      )}
    </Pagina>
  );
}
