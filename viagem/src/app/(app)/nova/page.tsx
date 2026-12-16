import Link from "next/link";
import { exigirPessoa } from "@/lib/auth";
import { balancoDaPessoa } from "@/lib/grupos";
import { infoTipo, primeiroNome } from "@/lib/cores";
import { despesaComAmigo } from "@/acoes/grupos";
import { Avatar, Cabecalho, Pagina, Secao, Selo, Vazio } from "@/componentes/pecas";

export const metadata = { title: "Nova despesa" };

/** "+ Despesa" fora de um grupo: em qual grupo, ou com quem? */
export default async function EscolherOnde() {
  const pessoa = await exigirPessoa();
  const { grupos, amigos } = await balancoDaPessoa(pessoa.id);
  const ativos = grupos.filter((g) => !g.grupo.arquivadoEm && g.grupo.tipo !== "dupla");
  const comConta = amigos.filter((a) => a.pessoaId);
  return (
    <Pagina abas>
      <Cabecalho titulo="Nova despesa" voltar="/" subtitulo="Em qual grupo, ou só com quem?" />
      {ativos.length === 0 && comConta.length === 0 ? (
        <Vazio emoji="👥" titulo="Primeiro, um grupo">
          <Link href="/grupos/novo" className="botao mt-3">Criar grupo</Link>
        </Vazio>
      ) : (
        <>
          <Secao titulo="Grupos">
            <ul className="cartao divide-y divide-linha">
              {ativos.map(({ grupo }) => {
                const t = infoTipo(grupo.tipo);
                return (
                  <li key={grupo.id}>
                    <Link href={`/g/${grupo.id}/nova`} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
                      <Selo emoji={t.emoji} cor={t.cor} tamanho={40} />
                      <span className="flex-1 font-medium">{grupo.nome}</span>
                      <span className="text-fosco" aria-hidden>›</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Secao>
          {comConta.length > 0 && (
            <Secao titulo="Só entre você e um amigo">
              <ul className="cartao divide-y divide-linha">
                {comConta.map((a) => (
                  <li key={a.chave}>
                    <form action={despesaComAmigo}>
                      <input type="hidden" name="pessoaId" value={a.pessoaId!} />
                      <button className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left">
                        <Avatar nome={a.nome} cor={a.cor} foto={a.foto} tamanho={40} />
                        <span className="flex-1 font-medium">{primeiroNome(a.nome)}</span>
                        <span className="text-fosco" aria-hidden>›</span>
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </Secao>
          )}
        </>
      )}
    </Pagina>
  );
}
