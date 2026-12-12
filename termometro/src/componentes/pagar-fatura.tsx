"use client";

import { useState } from "react";
import { curta, dataExiste, hoje } from "@/lib/datas";
import { comCifrao, paraCentavos, paraOTeclado } from "@/lib/dinheiro";
import type { Fatura } from "@/lib/fatura";
import { lancamentosVivos, loja } from "@/lib/loja";
import { Botao, CampoDeValor, Folha, Sobrescrito } from "./pecas";
import { useEstado } from "./usar-loja";

/**
 * Pagar a fatura com o dia e o valor que o banco cobrou.
 *
 * O toque de "Paguei a fatura" assume hoje e o total do app, que serve quando
 * tudo foi lançado. Aqui cabem os outros casos: a fatura foi paga dias atrás,
 * o banco cobrou um valor diferente (uma compra que faltou anotar), ou o
 * pagamento já foi lançado como uma saída qualquer — e então basta apontá-lo,
 * em vez de descontar o dinheiro duas vezes.
 */
export function PagarFatura({
  fatura,
  aoFechar,
}: {
  fatura: Fatura;
  aoFechar: () => void;
}) {
  const estado = useEstado();
  const [valor, setValor] = useState(paraOTeclado(fatura.totalCents));
  const [dia, setDia] = useState(hoje());
  const [erro, setErro] = useState<string | null>(null);

  // Saídas já lançadas que podem ser este pagamento: de pouco antes do
  // fechamento até hoje, com um valor na mesma ordem de grandeza da fatura.
  const candidatas = lancamentosVivos(estado)
    .filter(
      (l) =>
        !l.previsto &&
        !l.credito &&
        !l.id.startsWith("fatura-") &&
        l.tipo === "SAIDA" &&
        l.data >= fatura.fechamento &&
        l.data <= hoje() &&
        l.valorCents >= fatura.totalCents * 0.5 &&
        l.valorCents <= fatura.totalCents * 2,
    )
    .sort(
      (a, b) =>
        Math.abs(a.valorCents - fatura.totalCents) -
        Math.abs(b.valorCents - fatura.totalCents),
    )
    .slice(0, 4);

  function pagar() {
    const cents = paraCentavos(valor);
    if (cents === null || cents <= 0) {
      setErro("Digite o valor que saiu da conta.");
      return;
    }
    if (!dataExiste(dia)) {
      setErro("Escolha o dia do pagamento.");
      return;
    }
    if (dia < fatura.fechamento) {
      setErro(
        `A fatura fechou em ${curta(fatura.fechamento)}: o pagamento é a partir desse dia.`,
      );
      return;
    }
    loja.pagarFatura(fatura, dia, cents);
    aoFechar();
  }

  function usarEstaSaida(id: string) {
    const l = estado.lancamentos[id];
    if (!l) return;
    // O pagamento passa a ser a saída da fatura; a saída avulsa sai, para o
    // dinheiro não descontar duas vezes.
    loja.pagarFatura(fatura, l.data, l.valorCents);
    const agora = new Date().toISOString();
    loja.salvarVariosLancamentos([
      { ...l, apagadoEm: agora, atualizadoEm: agora },
    ]);
    aoFechar();
  }

  return (
    <Folha titulo="Pagar a fatura" aoFechar={aoFechar}>
      <p className="text-[0.8438rem] leading-snug text-fosco">
        Fatura que vence em {curta(fatura.vencimento)}. O app soma{" "}
        <b className="text-grafite">{comCifrao(fatura.totalCents)}</b>; coloque
        o que o banco cobrou, se for diferente.
      </p>

      <label className="mt-4 block">
        <Sobrescrito>Valor pago</Sobrescrito>
        <CampoDeValor valor={valor} aoMudar={setValor} />
      </label>

      <label className="mt-3 block">
        <Sobrescrito>Dia do pagamento</Sobrescrito>
        <input
          type="date"
          value={dia}
          onChange={(e) => setDia(e.target.value)}
          className="tabular mt-1.5 w-full rounded-folha border border-regua bg-cartao px-4 py-3 text-[1.0625rem] outline-none focus:border-saldo"
        />
      </label>

      {erro && <p className="mt-2 text-[0.8125rem] text-atencao">{erro}</p>}

      <Botao tipo="primario" onClick={pagar} className="mt-4 w-full">
        Registrar o pagamento
      </Botao>

      {candidatas.length > 0 && (
        <div className="mt-6">
          <Sobrescrito>Já lancei esse pagamento (Débito/Pix)</Sobrescrito>
          <p className="mt-1 text-[0.7812rem] leading-snug text-fosco">
            Toque na saída que foi o pagamento: ela vira o pagamento da fatura,
            sem descontar duas vezes.
          </p>
          <div className="mt-2">
            {candidatas.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => usarEstaSaida(l.id)}
                className="flex min-h-[44px] w-full items-baseline justify-between gap-3 border-b border-linha py-2.5 text-left last:border-b-0"
              >
                <span className="min-w-0 truncate text-[0.9062rem]">
                  {l.nota || "Débito/Pix"}
                  <span className="ml-2 text-[0.7812rem] text-fosco">
                    {curta(l.data)}
                  </span>
                </span>
                <span className="tabular text-[0.9062rem]">
                  {comCifrao(l.valorCents)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Folha>
  );
}
