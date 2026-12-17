import Link from "next/link";
import { infoTipo } from "@/lib/cores";
import { periodo } from "@/lib/datas";
import { Pilha } from "./pecas";

/** A faixa colorida do topo de cada grupo, na cor do tipo. */
export function TopoDoGrupo({
  grupo,
  membros,
  voltar = "/",
  titulo,
}: {
  grupo: { id: string; nome: string; tipo: string; inicio: string | null; fim: string | null };
  membros: { nome: string; cor: string; foto: string; saiu: boolean }[];
  voltar?: string;
  titulo?: string;
}) {
  const t = infoTipo(grupo.tipo);
  const ativos = membros.filter((m) => !m.saiu);
  return (
    <header className="-mx-4 mb-4 px-4 pb-5 text-white" style={{ background: `linear-gradient(160deg, ${t.cor}, ${t.cor}cc)` }}>
      <div className="topo-seguro flex items-center justify-between">
        <Link href={voltar} aria-label="Voltar" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-white/95">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </Link>
        <Link href={`/g/${grupo.id}/ajustes`} aria-label="Ajustes do grupo" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white/95">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
        </Link>
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-white/85">
            <span aria-hidden>{t.emoji}</span> {titulo ?? t.nome}
            {grupo.inicio && grupo.fim && ` · ${periodo(grupo.inicio, grupo.fim)}`}
          </p>
          <h1 className="mt-0.5 font-titulo text-[28px] font-bold leading-tight tracking-tight">{grupo.nome}</h1>
        </div>
        <Pilha pessoas={ativos} />
      </div>
    </header>
  );
}
