"use client";

import { useOptimistic, useTransition } from "react";
import { marcarEvento } from "@/app/(app)/acoes";

export interface ItemDaAgenda {
  id: string;
  hora: string;
  titulo: string;
  cor: string;
  conta: string;
  link?: string;
  feito: boolean;
}

/**
 * A agenda num bloco: a hora, uma barrinha na cor da conta, o compromisso e
 * uma caixinha para marcar como feito (a aula dada, o treino feito).
 */
export function AgendaDoDia({ lista }: { lista: ItemDaAgenda[] }) {
  const [, comecar] = useTransition();
  const [itens, alternar] = useOptimistic(lista, (atual, id: string) => atual.map((e) => (e.id === id ? { ...e, feito: !e.feito } : e)));
  return (
    <div className="cartao divide-y divide-linha overflow-hidden">
      {itens.map((e) => (
        <div key={e.id} className="flex items-center gap-3 px-4 py-3">
          <button
            onClick={() =>
              comecar(async () => {
                alternar(e.id);
                await marcarEvento(e.id, !e.feito);
              })
            }
            aria-label={e.feito ? "Desmarcar" : "Marcar como feito"}
            className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2 transition-colors ${
              e.feito ? "border-destaque bg-destaque text-white" : "border-regua hover:border-destaque"
            }`}
          >
            {e.feito && (
              <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2.2}>
                <path d="m2.5 6.2 2.3 2.3 4.7-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
          <a href={e.link} target="_blank" rel="noreferrer" className="flex min-w-0 flex-1 items-center gap-3">
            <span className="numeros w-11 shrink-0 text-[14px] text-fosco">{e.hora}</span>
            <span className="h-5 w-[3px] shrink-0 rounded-full" style={{ background: e.cor }} title={e.conta} />
            <span className={`min-w-0 flex-1 truncate text-[15px] ${e.feito ? "text-fosco line-through" : ""}`}>{e.titulo}</span>
          </a>
        </div>
      ))}
    </div>
  );
}
