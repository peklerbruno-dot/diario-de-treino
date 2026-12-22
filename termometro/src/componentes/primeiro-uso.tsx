"use client";

import { useState } from "react";
import { Botao, Cartao, CampoDeValor, Subtitulo } from "./pecas";
import { useEstado } from "./usar-loja";
import { paraCentavos } from "@/lib/dinheiro";
import {
  guardarSaldoInicial,
  lancamentosVivos,
  saldoInicialExplicito,
  type Estado,
} from "@/lib/loja";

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

export function precisaDoComeco(estado: Estado, ano: number): boolean {
  // Antes da primeira conversa com o servidor, "vazio" pode ser só "ainda não
  // chegou": num aparelho novo, o dono veria o convite por um instante.
  if (!estado.carregado || !estado.ultimaSincronizacao) return false;
  if (lancamentosVivos(estado).length > 0) return false;
  return (
    saldoInicialExplicito(estado, ano) === null &&
    saldoInicialExplicito(estado, ano - 1) === null
  );
}
