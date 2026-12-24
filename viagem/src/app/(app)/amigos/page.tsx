import Link from "next/link";
import { exigirPessoa } from "@/lib/auth";
import { balancoDaPessoa } from "@/lib/grupos";
import { formatar } from "@/lib/dinheiro";
import { Avatar, Cabecalho, Pagina, Secao, Vazio } from "@/componentes/pecas";

export const metadata = { title: "Amigos" };

export default async function Amigos() {
  const pessoa = await exigirPessoa();
  const { amigos } = await balancoDaPessoa(pessoa.id);
  const comSaldo = amigos
    .filter((a) => Object.values(a.porMoeda).some((v) => v !== 0))
    .sort((a, b) => Math.abs(Object.values(b.porMoeda)[0] ?? 0) - Math.abs(Object.values(a.porMoeda)[0] ?? 0));
  const quites = amigos.filter((a) => !Object.values(a.porMoeda).some((v) => v !== 0)).sort((a, b) => a.nome.localeCompare(b.nome));

  const linha = (a: (typeof amigos)[number]) => {
    const valores = Object.entries(a.porMoeda).filter(([, v]) => v !== 0);
    return (
      <li key={a.chave}>
        <Link href={`/amigos/${a.chave}`} className="flex min-h-[68px] items-center gap-3 px-4 py-3">
          <Avatar nome={a.nome} cor={a.cor} foto={a.foto} tamanho={44} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{a.nome}</span>
            <span className="block text-[13px] text-fosco">
              {a.porGrupo.length ? `em ${a.porGrupo.length} ${a.porGrupo.length === 1 ? "grupo" : "grupos"}` : a.pessoaId ? "tem conta" : "ainda sem conta"}
            </span>
          </span>
          <span className="text-right">
            {valores.length === 0 ? (
              <span className="text-[14px] text-fosco">quite</span>
            ) : (
              valores.map(([moeda, v]) => (
                <span key={moeda} className={`block leading-tight ${v > 0 ? "text-verde" : "text-laranja"}`}>
                  <span className="block text-[12px] font-medium">{v > 0 ? "te paga" : "você paga"}</span>
                  <span className="numero block font-bold">{formatar(Math.abs(v), moeda)}</span>
                </span>
              ))
            )}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <Pagina abas>
      <Cabecalho titulo="Amigos" subtitulo="Somando todos os grupos." />
      {amigos.length === 0 ? (
        <Vazio emoji="🫂" titulo="Ninguém por aqui ainda">Quem dividir um grupo com você aparece aqui, com o saldo de todos os grupos somado.</Vazio>
      ) : (
        <>
          {comSaldo.length > 0 && (
            <Secao titulo="Com saldo">
              <ul className="cartao divide-y divide-linha">{comSaldo.map(linha)}</ul>
            </Secao>
          )}
          {quites.length > 0 && (
            <Secao titulo="Quites">
              <ul className="cartao divide-y divide-linha">{quites.map(linha)}</ul>
            </Secao>
          )}
        </>
      )}
    </Pagina>
  );
}
