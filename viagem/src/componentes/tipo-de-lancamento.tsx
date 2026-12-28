import Link from "next/link";

/** No alto de "Lançar": um gasto do grupo ou alguém pagando alguém. */
export function TipoDeLancamento({ grupoId, ativo }: { grupoId: string; ativo: "gasto" | "pagamento" }) {
  const opcoes = [
    { chave: "gasto", nome: "Gasto", href: `/g/${grupoId}/nova` },
    { chave: "pagamento", nome: "Pagamento", href: `/g/${grupoId}/acertar?novo=1` },
  ];
  return (
    <header className="topo-seguro mb-3 flex items-center gap-1">
      <h1 className="sr-only">Lançar</h1>
      <Link href={`/g/${grupoId}`} aria-label="Voltar" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-realce">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </Link>
      <nav className="grid flex-1 grid-cols-2 gap-1 rounded-folha bg-linha p-1" aria-label="O que você quer lançar?">
      {opcoes.map((o) => (
        <Link
          key={o.chave}
          href={o.href}
          replace
          aria-current={ativo === o.chave ? "page" : undefined}
          className={`flex min-h-[44px] items-center justify-center rounded-[8px] text-[15px] font-semibold ${ativo === o.chave ? "bg-cartao text-realce shadow-cartao" : "text-grafite"}`}
        >
          {o.nome}
        </Link>
      ))}
      </nav>
    </header>
  );
}
