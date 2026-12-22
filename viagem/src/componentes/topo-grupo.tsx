import Link from "next/link";
import { infoTipo } from "@/lib/cores";
import { periodo } from "@/lib/datas";
import { Pilha } from "./pecas";

/** O cabeçalho do grupo, escrito na própria comanda: voltar, nome, quem está, ajustes. */
export function BarraDoGrupo({
  grupo,
  membros,
}: {
  grupo: { id: string; nome: string; tipo: string; inicio: string | null; fim: string | null };
  membros: { nome: string; cor: string; foto: string; saiu: boolean }[];
}) {
  const t = infoTipo(grupo.tipo);
  return (
    <div className="topo-seguro -mx-1 mb-4">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="Voltar aos grupos" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-realce">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </Link>
        <Link href={`/g/${grupo.id}/ajustes`} className="-mr-1 inline-flex min-h-[44px] items-center gap-2 rounded-pilula px-2 text-[15px] font-semibold text-realce">
          <Pilha pessoas={membros.filter((m) => !m.saiu)} tamanho={28} max={4} />
          Ajustes
        </Link>
      </div>
      <h1 className="titulo mt-2 text-[28px] leading-tight">{grupo.nome}</h1>
      <p className="text-[14px] text-fosco">
        {t.emoji} {grupo.tipo === "dupla" ? t.nome : grupo.inicio && grupo.fim ? periodo(grupo.inicio, grupo.fim) : t.nome}
      </p>
      <hr className="mt-4 border-dashed border-regua" />
    </div>
  );
}
