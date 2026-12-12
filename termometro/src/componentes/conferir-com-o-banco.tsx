"use client";

import { useState } from "react";
import { curta } from "@/lib/datas";
import { aoReal, comCifrao, paraCentavos } from "@/lib/dinheiro";
import {
  CHAVE_DA_CONFERENCIA,
  CHAVE_DO_CARTAO,
  DIAS_ENTRE_CONFERENCIAS,
  diasSemConferir,
  faturasDoCartao,
  lerCartao,
  lerConferencia,
  type Fatura,
} from "@/lib/fatura";
import { lancamentosVivos, loja } from "@/lib/loja";
import { Botao, Cartao, CampoDeValor, Folha, Sobrescrito } from "./pecas";
import { useEstado } from "./usar-loja";

/**
 * Conferir a fatura com o banco: digitar o que o app do banco mostra e ver a
 * diferença. O app não corrige sozinho — diz de quanto é a diferença e deixa
 * escolher o que fazer, porque inventar um número é exatamente o que se quer
 * evitar.
 *
 *  - fatura aberta, o banco tem mais: lança a diferença como compra no crédito
 *    ("Ajuste com o banco"), e as compras novas continuam somando por cima;
 *  - fatura fechada: o valor do banco é final, e pode valer no lugar da soma;
 *  - bateu: só registra que foi conferida.
 */
export function ConferirComOBanco({
  fatura,
  aoFechar,
}: {
  fatura: Fatura;
  aoFechar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const banco = texto.trim() ? paraCentavos(texto) : null;
  const bancoReais = banco === null ? null : aoReal(banco);
  const diferenca =
    bancoReais === null ? null : bancoReais - aoReal(fatura.totalCents);
  const aberta = fatura.estado === "aberta";

  return (
    <Folha titulo="Conferir com o banco" aoFechar={aoFechar}>
      <p className="text-[0.84rem] leading-snug text-fosco">
        Fatura que vence em {curta(fatura.vencimento)}. O app soma{" "}
        <b className="text-grafite">{comCifrao(fatura.totalCents)}</b>. Digite o
        que o app do banco mostra para ela.
      </p>

      <label className="mt-4 block">
        <Sobrescrito>O banco mostra</Sobrescrito>
        <CampoDeValor valor={texto} aoMudar={setTexto} autoFocus />
      </label>

      {diferenca !== null && (
        <Cartao className="mt-3 px-4 py-3">
          {diferenca === 0 ? (
            <p className="text-[0.9375rem] text-grafite">
              Bateu. O app e o banco dizem o mesmo.
            </p>
          ) : diferenca > 0 ? (
            <p className="text-[0.9375rem] leading-snug text-grafite">
              Faltam <b>{comCifrao(diferenca)}</b> no app: compras no cartão que
              não foram lançadas (ou parcelas).
            </p>
          ) : (
            <p className="text-[0.9375rem] leading-snug text-grafite">
              O app tem <b>{comCifrao(-diferenca)}</b> a mais do que o banco:
              confira se alguma compra foi lançada duas vezes ou já foi
              estornada.
            </p>
          )}
        </Cartao>
      )}

      <div className="mt-4 space-y-2">
        {diferenca === 0 && (
          <Botao
            tipo="primario"
            onClick={() => {
              loja.registrarConferencia();
              aoFechar();
            }}
            className="w-full"
          >
            Conferi, está certo
          </Botao>
        )}
        {diferenca !== null && diferenca > 0 && aberta && (
          <Botao
            tipo="primario"
            onClick={() => {
              loja.lancarDiferencaDaFatura(fatura, diferenca);
              aoFechar();
            }}
            className="w-full"
          >
            Lançar a diferença ({comCifrao(diferenca)})
          </Botao>
        )}
        {diferenca !== null &&
          diferenca !== 0 &&
          !aberta &&
          bancoReais !== null && (
            <Botao
              tipo="primario"
              onClick={() => {
                loja.acertarFatura(fatura, bancoReais);
                aoFechar();
              }}
              className="w-full"
            >
              Usar o valor do banco ({comCifrao(bancoReais)})
            </Botao>
          )}
        {diferenca !== null && diferenca !== 0 && (
          <Botao
            onClick={() => {
              loja.registrarConferencia();
              aoFechar();
            }}
            className="w-full"
          >
            Só anotar que conferi
          </Botao>
        )}
      </div>
      <p className="mt-3 text-[0.78rem] leading-snug text-fosco">
        {aberta
          ? "Numa fatura aberta o valor muda a cada compra; por isso a diferença vira uma compra de ajuste, e as próximas continuam somando."
          : "Numa fatura fechada o valor do banco é o final, e passa a valer em toda a conta do app."}
      </p>
    </Folha>
  );
}

/**
 * O hábito, sem automação: passada uma semana desde a última conferência, um
 * cartão pergunta se a fatura bate com o banco. Quem confere sabe o que deve;
 * quem não confere descobre no vencimento.
 */
export function LembreteDeConferencia({ agora }: { agora: string }) {
  const estado = useEstado();
  const [conferindo, setConferindo] = useState(false);
  const cartao = lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  if (!cartao) return null;

  const faturas = faturasDoCartao(
    lancamentosVivos(estado),
    cartao,
    agora,
    estado.usuario?.id ?? "dono",
  ).filter((f) => f.estado !== "paga");
  // A que mais pesa agora: a fechada esperando pagamento; senão a aberta.
  const alvo =
    faturas.find((f) => f.estado === "fechada") ??
    [...faturas].sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
  if (!alvo) return null;

  const ultima = lerConferencia(estado.ajustes[CHAVE_DA_CONFERENCIA]?.valor);
  const dias = diasSemConferir(ultima, agora);
  if (dias !== null && dias < DIAS_ENTRE_CONFERENCIAS) return null;

  return (
    <>
      <section className="mb-5">
        <Cartao className="px-4 py-3">
          <p className="text-[0.9375rem] leading-snug text-grafite">
            {dias === null
              ? "A fatura ainda não foi conferida com o banco."
              : `Faz ${dias} dias que você não confere a fatura com o banco.`}{" "}
            O app soma <b>{comCifrao(alvo.totalCents)}</b>.
          </p>
          <div className="mt-2 flex gap-2">
            <Botao tipo="primario" onClick={() => setConferindo(true)}>
              Conferir agora
            </Botao>
            <Botao onClick={() => loja.adiarConferencia()}>Depois</Botao>
          </div>
        </Cartao>
      </section>
      {conferindo && (
        <ConferirComOBanco
          fatura={alvo}
          aoFechar={() => setConferindo(false)}
        />
      )}
    </>
  );
}
