"use client";

import { useState } from "react";
import { Botao, Cartao, CampoDeValor, Subtitulo } from "./pecas";
import { useAnoCalculado, useEstado } from "./usar-loja";
import { diasNoMes, curta, montarData, partesDaData } from "@/lib/datas";
import { comCifrao, paraCentavos } from "@/lib/dinheiro";
import {
  primeiroDiaNoVermelho,
  sobraPorDia,
  type AnoCalculado,
} from "@/lib/calculo";
import {
  guardarSaldoInicial,
  lancamentosVivos,
  saldoInicialExplicito,
  type Estado,
} from "@/lib/loja";
import { CHAVE_DO_CARTAO, faturaPorDia, lerCartao } from "@/lib/fatura";

/**
 * O que a aba Hoje respondia, numa linha no topo do Mês: quanto sobra no fim
 * do mês (já sem a fatura) e quanto dá por dia até lá. Só no mês de agora.
 */
export function ResumoDeAgora({ agora }: { agora: string }) {
  const { ano, mes } = partesDaData(agora);
  const anoCalculado = useAnoCalculado(ano);
  const anoSeguinte = useAnoCalculado(ano + 1);
  const estado = useEstado();
  if (!estado.carregado) return null;
  const doMes = anoCalculado.meses[mes - 1];
  const cartao = lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  const fimDoMes = montarData(ano, mes, diasNoMes(ano, mes));
  const [noFim] = cartao
    ? faturaPorDia(
        [fimDoMes],
        [doMes.totais.saldoFechamentoCents],
        lancamentosVivos(estado),
        cartao,
        estado.usuario?.id ?? "dono",
      )
    : [{ faturaCents: 0 }];
  const comprometido = noFim.faturaCents;
  const livreNoFim = doMes.totais.saldoFechamentoCents - comprometido;
  return (
    <Cartao className="mt-3 px-4 py-3">
      <p className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
        <span className="text-grafite">Sobra no fim do mês</span>
        <b
          className={`tabular whitespace-nowrap ${livreNoFim < 0 ? "text-atencao" : ""}`}
        >
          {comCifrao(livreNoFim)}
        </b>
      </p>
      <DaPorDia
        ano={anoCalculado}
        agora={agora}
        comprometidoCents={comprometido}
      />
      <AvisoDoVermelho ano={anoCalculado} proximo={anoSeguinte} agora={agora} />
    </Cartao>
  );
}

/**
 * A frase que a planilha nunca soube dizer: quanto dá por dia.
 *
 * É o fechamento previsto do mês — que já desconta tudo o que ainda vem —
 * dividido pelos dias que faltam. Quem abre o app depois de um gasto quer
 * exatamente isto: "posso ou não posso?".
 */
function DaPorDia({
  ano,
  agora,
  comprometidoCents,
}: {
  ano: AnoCalculado;
  agora: string;
  comprometidoCents: number;
}) {
  const sobra = sobraPorDia(ano, agora, comprometidoCents);
  if (!sobra) return null;

  if (sobra.noVermelho) {
    return (
      <p className="mt-1 text-[0.8125rem] text-grafite">
        O mês já fecha abaixo de zero — cada gasto agora aprofunda.
      </p>
    );
  }

  if (sobra.porDiaCents === 0) {
    // Fecha em zero ou com uns trocados: não é vermelho, mas não dá um real
    // por dia. Dizer "abaixo de zero" aqui seria mentira; dizer "dá R$ 0" também.
    return (
      <p className="mt-1 text-[0.8125rem] text-grafite">
        Sobra menos de R$ 1 por dia até o fim do mês
        {sobra.gastoDeHojeCents > 0 ? (
          <>
            {" "}
            — hoje já foi{" "}
            <b className="tabular text-tinta">
              {comCifrao(sobra.gastoDeHojeCents)}
            </b>
          </>
        ) : null}
        .
      </p>
    );
  }

  return (
    <p className="mt-1 text-[0.8125rem] text-grafite">
      Dá <b className="tabular text-tinta">{comCifrao(sobra.porDiaCents)}</b>{" "}
      por dia até o fim do mês
      {sobra.gastoDeHojeCents > 0 ? (
        <>
          {" "}
          — hoje já foi{" "}
          <b className="tabular text-tinta">
            {comCifrao(sobra.gastoDeHojeCents)}
          </b>
        </>
      ) : null}
      .
    </p>
  );
}

/** O aviso que o motor sempre soube dar e nenhuma tela mostrava. */
function AvisoDoVermelho({
  ano,
  proximo,
  agora,
}: {
  ano: AnoCalculado;
  proximo: AnoCalculado;
  agora: string;
}) {
  // Em novembro, o vermelho de janeiro também é "daqui para a frente".
  const dia =
    primeiroDiaNoVermelho(ano, agora) ?? primeiroDiaNoVermelho(proximo, agora);
  if (!dia) return null;

  return (
    <p className="mt-2 text-[0.8125rem] leading-snug text-atencao">
      Se nada mudar, o saldo cruza o zero em <b>{curta(dia.data)}</b> (
      {comCifrao(dia.saldoCents)}).
    </p>
  );
}

/**
 * O primeiro passo de uma conta nova: dizer com quanto se começa.
 *
 * Sem isso o saldo abre em zero e o primeiro gasto já põe tudo no vermelho —
 * o app parece quebrado no primeiro minuto. A pergunta é a de hoje, e não a de
 * 1º de janeiro, porque é a que se sabe responder olhando o banco; numa conta
 * vazia as duas dão o mesmo número. Some sozinha assim que houver um saldo
 * guardado ou qualquer lançamento.
 */
export function PrimeiroUso({ ano }: { ano: number }) {
  const estado = useEstado();
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  if (!precisaDoComeco(estado, ano)) return null;

  const guardar = () => {
    const cents = paraCentavos(valor || "0");
    if (cents === null) {
      setErro(
        "Não entendi o valor. Digite só o número, como 1500 ou 1.500,00.",
      );
      return;
    }
    guardarSaldoInicial(ano, cents);
  };

  return (
    <Cartao className="mt-4 px-5 py-4">
      <Subtitulo>Para começar: quanto você tem hoje?</Subtitulo>
      <p className="mt-1 text-[0.9062rem] leading-relaxed text-grafite">
        Some o que está na conta e na carteira. É daqui que o app conta o seu
        saldo, dia a dia.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        className="mt-1 flex items-end gap-2"
      >
        <div className="flex-1">
          <CampoDeValor
            valor={valor}
            aoMudar={(v) => {
              setValor(v);
              setErro(null);
            }}
          />
        </div>
        <Botao submit tipo="primario">
          Começar
        </Botao>
      </form>
      {erro && (
        <p role="alert" className="mt-2 text-[0.875rem] text-atencao">
          {erro}
        </p>
      )}
    </Cartao>
  );
}

function precisaDoComeco(estado: Estado, ano: number): boolean {
  // Antes da primeira conversa com o servidor, "vazio" pode ser só "ainda não
  // chegou": num aparelho novo, o dono veria o convite por um instante.
  if (!estado.carregado || !estado.ultimaSincronizacao) return false;
  if (lancamentosVivos(estado).length > 0) return false;
  return (
    saldoInicialExplicito(estado, ano) === null &&
    saldoInicialExplicito(estado, ano - 1) === null
  );
}
