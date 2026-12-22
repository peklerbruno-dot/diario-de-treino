"use client";

import { useState } from "react";
import {
  Cartao,
  Dinheiro,
  Linha,
  Subtitulo,
  Titulo,
  Voltar,
} from "@/componentes/pecas";
import { useAnoCalculado, useEstado } from "@/componentes/usar-loja";
import { MESES_CURTOS, hoje, partesDaData } from "@/lib/datas";
import { comCifrao, emReais } from "@/lib/dinheiro";
import { anosComDados } from "@/lib/loja";
import { CHAVE_DO_CARTAO, lerCartao } from "@/lib/fatura";

/** O ano inteiro de uma vez: a linha do saldo e os doze meses em números. */
export function TelaDoAno() {
  const agora = hoje();
  const [ano, setAno] = useState(partesDaData(agora).ano);
  const estado = useEstado();
  const calculado = useAnoCalculado(ano);
  const anos = anosComDados(estado, [partesDaData(agora).ano, ano]);

  const t = calculado.totais;
  const comCartao = !!lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  // As compras no crédito ficam fora do diário (vão para a fatura); a linha
  // Crédito do ano soma as duas coisas, como a coluna Crédito do Mês.
  const creditoCents = calculado.meses.reduce(
    (soma, m) => soma + m.totais.creditoCents,
    0,
  );

  return (
    <div>
      <header>
        <Voltar para="/mais" nome="Mais" />
        {/* O ano aparece uma vez só: é o título, e é ele que se toca para
            trocar de ano quando há mais de um. */}
        {anos.length < 2 ? (
          <Titulo>{ano}</Titulo>
        ) : (
          <Titulo>
            <label className="inline-flex items-center gap-1">
              <span className="sr-only">Ano</span>
              <select
                value={ano}
                onChange={(e) => setAno(Number(e.target.value))}
                className="cursor-pointer appearance-none bg-transparent pr-1 text-[1.875rem] font-extrabold tracking-[-0.02em] text-tinta outline-none"
              >
                {anos.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <span aria-hidden className="text-[1.25rem] text-fosco">
                ▾
              </span>
            </label>
          </Titulo>
        )}
      </header>

      <section className="mt-5">
        <Subtitulo className="mb-2">Mês a mês</Subtitulo>
        <Cartao className="overflow-hidden">
          <table className="w-full border-collapse whitespace-nowrap text-[0.9375rem]">
            <thead>
              <tr className="border-b border-linha text-[0.75rem] font-semibold text-grafite">
                <th scope="col" className="px-3 py-2 text-left font-semibold">
                  Mês
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Entradas
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Saídas
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Conta
                </th>
              </tr>
            </thead>
            <tbody>
              {calculado.meses.map((mes) => {
                // Mês sem nada é célula em branco, como no Mês: uma coluna de
                // zeros coloridos não diz nada e cansa o olho.
                const parado =
                  mes.totais.entradasCents === 0 &&
                  mes.totais.saidaTotalCents === 0;
                return (
                  <tr
                    key={mes.mes}
                    className="border-b border-linha last:border-b-0"
                  >
                    <th scope="row" className="px-3 py-2 text-left font-normal">
                      {MESES_CURTOS[mes.mes - 1]}
                    </th>
                    <td className="tabular px-3 py-2 text-right text-entrada">
                      {parado ? "" : emReais(mes.totais.entradasCents)}
                    </td>
                    <td className="tabular px-3 py-2 text-right text-saida">
                      {parado ? "" : emReais(mes.totais.saidaTotalCents)}
                    </td>
                    <td
                      className={`tabular px-3 py-2 text-right font-medium ${
                        mes.totais.saldoFechamentoCents < 0
                          ? "text-atencao"
                          : parado
                            ? "text-fosco"
                            : "text-tinta"
                      }`}
                    >
                      {emReais(mes.totais.saldoFechamentoCents)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Cartao>
        <p className="mt-1.5 px-1 text-[0.7812rem] text-fosco">
          {comCartao
            ? "Em reais. Saídas: o que saiu da conta, com a fatura paga. Conta: como o mês terminou."
            : "Em reais. Saídas: débito/Pix mais o diário. Conta: como o mês terminou."}
        </p>
      </section>

      <section className="mt-6">
        <Subtitulo className="mb-2">O ano inteiro</Subtitulo>
        <Cartao className="px-4 py-1">
          <Linha rotulo="Começou com">
            <span className="tabular text-[0.9375rem]">
              {comCifrao(calculado.saldoInicialCents)}
            </span>
          </Linha>
          <Linha rotulo="Entradas">
            <Dinheiro cents={t.entradasCents} papel="entrada" />
          </Linha>
          <Linha rotulo="Débito/Pix">
            <Dinheiro cents={t.saidasCents} papel="saida" />
          </Linha>
          <Linha rotulo={comCartao ? "Crédito" : "Diário"}>
            <Dinheiro
              cents={comCartao ? t.diarioCents + creditoCents : t.diarioCents}
              papel={comCartao ? "credito" : "diario"}
            />
          </Linha>
          <Linha rotulo="Entrada sua" detalhe="sem repasse de fora">
            <span className="tabular text-[0.9375rem]">
              {comCifrao(t.entradaPropriaCents)}
            </span>
          </Linha>
          <Linha rotulo="Investido">
            <span className="tabular text-[0.9375rem]">
              {comCifrao(t.investidoCents)}
              {t.entradaPropriaCents > 0 && (
                <span className="ml-2 text-fosco">
                  {((t.investidoCents / t.entradaPropriaCents) * 100).toFixed(
                    1,
                  )}
                  %
                </span>
              )}
            </span>
          </Linha>
          <Linha rotulo="Sobrou no ano" forte>
            <Dinheiro cents={t.performanceCents} papel="saldo" />
          </Linha>
          <Linha rotulo="Termina com" forte>
            <Dinheiro cents={calculado.saldoFinalCents} papel="saldo" />
          </Linha>
        </Cartao>
      </section>
    </div>
  );
}
