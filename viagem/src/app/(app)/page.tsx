import Link from "next/link";
import { exigirPessoa } from "@/lib/auth";
import { balancoDaPessoa } from "@/lib/grupos";
import { Comanda } from "@/componentes/comanda";
import { infoTipo } from "@/lib/cores";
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
        <h1 className="titulo text-[30px] leading-tight">Grupos</h1>
        <Link href="/grupos/novo" className="botao-suave">
          Novo grupo
        </Link>
      </header>

      {ativos.length > 1 && <Comanda rotulo="Somando tudo" valor={totalPorMoeda} />}

      <div className="mt-6">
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
          <ul className="cartao divide-y divide-linha overflow-hidden">{lista.map(({ grupo, meuSaldo, somadoEm, conta }) => {
            const tipo = infoTipo(grupo.tipo);
            return (
              <li key={grupo.id}><Link href={`/g/${grupo.id}`} className="flex items-center gap-3.5 px-4 py-3.5 active:bg-linha">
                <Selo emoji={tipo.emoji} cor={tipo.cor} tamanho={46} />
                <div className="min-w-0 flex-1">
                  <p className="titulo truncate text-[18px]">{grupo.nome}</p>
                  {conta && !somadoEm && <p className="truncate text-[13px] text-fosco">saldo de {conta}</p>}
                </div>
                {somadoEm ? (
                  <span className="shrink-0 text-right text-[13px] leading-tight text-fosco">somado em<br />{somadoEm}</span>
                ) : (
                  <Relacao valor={meuSaldo?.liquido ?? 0} moeda={grupo.moedaBase} tamanho="pequeno" rotulos={{ positivo: "te devem", negativo: "você deve", zero: "quite" }} />
                )}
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
