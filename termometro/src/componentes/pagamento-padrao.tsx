"use client";

import { Subtitulo } from "./pecas";
import { useEstado } from "./usar-loja";
import {
  CHAVE_DO_CARTAO,
  CHAVE_DO_PAGAMENTO_PADRAO,
  lerCartao,
} from "@/lib/fatura";
import { comprasNascemNoCredito, loja } from "@/lib/loja";

/** Como uma compra nova nasce. Um toque em Ajustes que o app inteiro respeita. */
export function PagamentoPadrao() {
  const estado = useEstado();
  const credito = comprasNascemNoCredito(estado);
  // Com o cartão, o "+ Crédito" é sempre no cartão: a escolha vale só para os
  // valores rápidos do Gastei.
  const temCartao = !!lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  return (
    <section className="mt-6">
      <Subtitulo className="mb-2">Compras novas começam no</Subtitulo>
      <div
        className="flex gap-2"
        role="group"
        aria-label="Como as compras novas começam"
      >
        {([true, false] as const).map((c) => (
          <button
            key={String(c)}
            type="button"
            aria-pressed={credito === c}
            onClick={() =>
              loja.definirAjuste(
                CHAVE_DO_PAGAMENTO_PADRAO,
                c ? "credito" : "debito",
              )
            }
            className={`min-h-[44px] flex-1 rounded-full text-[0.9062rem] shadow-baixa ${
              credito === c
                ? "bg-heroi font-semibold text-heroi-tinta"
                : "bg-cartao text-tinta"
            }`}
          >
            {c ? "Crédito" : "Débito / Pix"}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[0.8125rem] leading-snug text-fosco">
        {temCartao
          ? "Vale para os valores rápidos do Gastei. O + Crédito é sempre no cartão."
          : "Vale para os botões do Gastei e para o + Diário. Em cada gasto dá para trocar."}
      </p>
    </section>
  );
}
