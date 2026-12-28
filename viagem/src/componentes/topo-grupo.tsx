import Link from "next/link";

/** O cabeçalho do grupo, escrito na própria comanda: voltar, nome e ajustes. */
export function BarraDoGrupo({ grupo }: { grupo: { id: string; nome: string } }) {
  return (
    <div className="topo-seguro -mx-1 mb-3 flex items-center gap-1">
      <Link href="/" aria-label="Voltar aos grupos" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-realce">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </Link>
      <h1 className="titulo min-w-0 flex-1 truncate text-[22px]">{grupo.nome}</h1>
      <Link href={`/g/${grupo.id}/ajustes`} className="-mr-1 inline-flex min-h-[44px] shrink-0 items-center px-2 text-[15px] font-semibold text-realce">Ajustes</Link>
    </div>
  );
}
