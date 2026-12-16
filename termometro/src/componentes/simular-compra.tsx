"use client";

import { useState } from "react";
import { curta, hoje, nomeDoMes, partesDaData } from "@/lib/datas";
import { comCifrao, paraCentavos } from "@/lib/dinheiro";
import { CHAVE_DO_CARTAO, lerCartao } from "@/lib/fatura";
import {
  comprasNascemNoCredito,
  lancamentosVivos,
  rateioApto,
  saldosIniciaisDigitados,
} from "@/lib/loja";
import { simularCompra } from "@/lib/simulacao";
import { Cartao, CampoDeValor, Folha, Sobrescrito } from "./pecas";
import { useEstado } from "./usar-loja";

/** O link que abre a simulação. */
export function BotaoDeSimular({ className = "" }: { className?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className={`inline-flex min-h-[44px] items-center text-[0.875rem] text-grafite underline ${className}`}
      >
        E se eu comprar…?
      </button>
      {aberto && <SimularCompra aoFechar={() => setAberto(false)} />}
    </>
  );
}

/**
 * "E se eu comprar R$ X?" — mostra antes e depois, sem lançar nada: a sobra
 * do fim do mês, quanto dá por dia, as faturas que mudam e o limite livre.
 */
export function SimularCompra({ aoFechar }: { aoFechar: () => void }) {
  const estado = useEstado();
  const cartao = lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  const [texto, setTexto] = useState("");
  const [credito, setCredito] = useState(() => comprasNascemNoCredito(estado));
  const [vezes, setVezes] = useState(1);
  const agora = hoje();
  const total = texto.trim() ? paraCentavos(texto) : null;
  const nomeDoMesAtual = nomeDoMes(partesDaData(agora).mes).toLowerCase();

  const r =
    total && total > 0
      ? simularCompra(
          {
            lancamentos: lancamentosVivos(estado),
            saldosIniciais: saldosIniciaisDigitados(estado),
            rateioAptoPercent: rateioApto(estado),
            cartao,
            hoje: agora,
            usuarioId: estado.usuario?.id ?? "dono",
          },
          {
            totalCents: total,
            vezes: credito ? vezes : 1,
            credito: credito && !!cartao,
          },
        )
      : null;

  const linha = (rotulo: string, antes: number, depois: number) => (
    <p className="flex items-baseline justify-between gap-3 py-1 text-[0.9375rem]">
      <span className="text-grafite">{rotulo}</span>
      <span className="tabular whitespace-nowrap">
        <span className="text-fosco">{comCifrao(antes)}</span> →{" "}
        <b className={depois < 0 ? "text-atencao" : ""}>{comCifrao(depois)}</b>
      </span>
    </p>
  );

  return (
    <Folha titulo="E se eu comprar…?" aoFechar={aoFechar}>
      <p className="text-[0.84rem] leading-snug text-fosco">
        Só uma conta: nada é lançado. Digite o valor total da compra.
      </p>
      <label className="mt-3 block">
        <Sobrescrito>Valor total</Sobrescrito>
        <CampoDeValor valor={texto} aoMudar={setTexto} autoFocus />
      </label>

      {cartao && (
        <div className="mt-3 flex gap-2" role="group" aria-label="Como pagaria">
          {([true, false] as const).map((c) => (
            <button
              key={String(c)}
              type="button"
              aria-pressed={credito === c}
              onClick={() => setCredito(c)}
              className={`min-h-[44px] flex-1 rounded-full text-[0.9062rem] shadow-baixa ${
                credito === c
                  ? "bg-heroi font-semibold text-heroi-tinta"
                  : "bg-cartao text-tinta"
              }`}
            >
              {c ? "No crédito" : "Débito / Pix"}
            </button>
          ))}
        </div>
      )}
      {cartao && credito && (
        <label className="mt-3 flex items-center gap-2 text-[0.875rem] text-grafite">
          Em
          <select
            value={vezes}
            onChange={(e) => setVezes(Number(e.target.value))}
            className="rounded-folha border border-regua bg-cartao px-2 py-2 text-[0.9375rem]"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "1 vez" : `${n}x`}
              </option>
            ))}
          </select>
          {r && vezes > 1 && (
            <span className="text-fosco">de {comCifrao(r.parcelaCents)}</span>
          )}
        </label>
      )}

      {r && (
        <Cartao className="mt-4 px-4 py-3">
          <p
            className={`mb-2 text-[0.9375rem] font-semibold ${
              r.depois.sobraNoFimCents < 0 ? "text-atencao" : "text-tinta"
            }`}
          >
            {r.depois.sobraNoFimCents < 0
              ? `Não dá: ${nomeDoMesAtual} fecharia no vermelho.`
              : `Dá: ainda sobram ${comCifrao(r.depois.sobraNoFimCents)} no fim de ${nomeDoMesAtual}.`}
          </p>
          {linha(
            `Sobra no fim de ${nomeDoMesAtual}`,
            r.antes.sobraNoFimCents,
            r.depois.sobraNoFimCents,
          )}
          {r.antes.porDiaCents !== null &&
            r.depois.porDiaCents !== null &&
            linha("Dá por dia", r.antes.porDiaCents, r.depois.porDiaCents)}
          {r.antes.limiteLivreCents !== null &&
            r.depois.limiteLivreCents !== null &&
            linha(
              "Limite livre",
              r.antes.limiteLivreCents,
              r.depois.limiteLivreCents,
            )}
          {r.faturas.slice(0, 6).map((f) => (
            <div key={f.vencimento}>
              {linha(
                `Fatura de ${curta(f.vencimento)}`,
                f.antesCents,
                f.depoisCents,
              )}
            </div>
          ))}
        </Cartao>
      )}
      <p className="mt-3 text-[0.78rem] leading-snug text-fosco">
        Para lançar de verdade, use o + Lançar.
      </p>
    </Folha>
  );
}
