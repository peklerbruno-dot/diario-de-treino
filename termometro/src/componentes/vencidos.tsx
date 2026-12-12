"use client";

import { Cartao, Subtitulo } from "./pecas";
import { useEstado } from "./usar-loja";
import { previstosVencidos } from "@/lib/calculo";
import { curta } from "@/lib/datas";
import { comCifrao } from "@/lib/dinheiro";
import { lancamentosVivos, loja } from "@/lib/loja";
import { NOME_DO_TIPO } from "@/lib/tipos";

/**
 * Os previstos que passaram da data sem ninguém dizer se aconteceram.
 *
 * Cada um distorce o saldo em silêncio: a tela jura que o dinheiro saiu, e
 * talvez não tenha saído. Conferir aqui é um toque por linha — "Aconteceu"
 * confirma, "Não houve" apaga (com desfazer) — e o cartão some sozinho quando
 * não há o que conferir.
 */
export function Vencidos({ agora }: { agora: string }) {
  const estado = useEstado();
  const vencidos = previstosVencidos(lancamentosVivos(estado), agora);
  if (vencidos.length === 0) return null;

  const mostrados = vencidos.slice(0, 4);

  return (
    <section className="mb-5">
      <Subtitulo className="mb-2">Aconteceu mesmo?</Subtitulo>
      <Cartao className="px-4 py-1">
        {mostrados.map((l) => (
          <div
            key={l.id}
            className="flex items-center justify-between gap-2 border-b border-linha py-2.5 last:border-b-0"
          >
            <span className="min-w-0">
              <span className="block truncate text-[0.9062rem]">
                {l.nota || NOME_DO_TIPO[l.tipo]}
              </span>
              <span className="tabular block text-[0.7812rem] text-fosco">
                {curta(l.data)} · {comCifrao(l.valorCents)}
              </span>
            </span>
            <span className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => loja.confirmarLancamento(l.id)}
                className="min-h-[44px] rounded-full bg-heroi px-3.5 text-[0.8125rem] font-semibold text-heroi-tinta"
              >
                Aconteceu
              </button>
              <button
                type="button"
                onClick={() => loja.apagarLancamento(l.id)}
                className="min-h-[44px] rounded-full bg-papel px-3 text-[0.8125rem] text-grafite"
              >
                Não houve
              </button>
            </span>
          </div>
        ))}
        {vencidos.length > mostrados.length && (
          <p className="py-2.5 text-[0.7812rem] text-fosco">
            E mais {vencidos.length - mostrados.length} — estão nos dias do Mês.
          </p>
        )}
        {vencidos.length > 1 && (
          <div className="border-t border-linha py-2.5">
            <button
              type="button"
              onClick={() => {
                for (const l of vencidos) loja.confirmarLancamento(l.id);
              }}
              className="text-[0.8438rem] font-medium text-tinta underline"
            >
              Aconteceram todos como previsto
            </button>
          </div>
        )}
      </Cartao>
    </section>
  );
}
