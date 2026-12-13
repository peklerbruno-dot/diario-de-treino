"use client";

import { useState } from "react";
import { curta, hoje } from "@/lib/datas";
import { comCifrao, paraCentavos, paraOTeclado } from "@/lib/dinheiro";
import {
  CHAVE_DOS_IMPOSTOS,
  competenciaParaConfirmar,
  dasDe,
  faturamentoPrevisto,
  lerConfigDosImpostos,
  nomeDaCompetencia,
  prefixoDoFaturamento,
  vencimentoDoDas,
  type ConfigDosImpostos,
} from "@/lib/impostos";
import { loja } from "@/lib/loja";
import { Botao, Cartao, CampoDeValor, Folha, Sobrescrito } from "./pecas";
import { useEstado } from "./usar-loja";

/** O faturamento confirmado de cada mês, lido de Ajustes. */
export function faturamentosConfirmados(
  ajustes: Record<string, { valor: string }>,
): Record<string, number> {
  const mapa: Record<string, number> = {};
  for (const [chave, a] of Object.entries(ajustes)) {
    if (!chave.startsWith(prefixoDoFaturamento)) continue;
    const n = Number(a.valor);
    if (Number.isFinite(n) && n > 0)
      mapa[chave.slice(prefixoDoFaturamento.length)] = n;
  }
  return mapa;
}

/**
 * Confirmar quanto a empresa faturou num mês — a soma das notas emitidas. É o
 * número de que o DAS do mês seguinte sai: com ele o app deixa de estimar e
 * passa a saber.
 */
export function ConfirmarFaturamento({
  competencia,
  config,
  inicialCents,
  aoFechar,
}: {
  competencia: string;
  config: ConfigDosImpostos;
  inicialCents?: number;
  aoFechar: () => void;
}) {
  const [texto, setTexto] = useState(
    paraOTeclado(inicialCents ?? faturamentoPrevisto(config)),
  );
  const cents = texto.trim() ? paraCentavos(texto) : null;
  const vence = vencimentoDoDas(competencia);

  return (
    <Folha
      titulo={`Faturamento de ${nomeDaCompetencia(competencia)}`}
      aoFechar={aoFechar}
    >
      <p className="text-[0.84rem] leading-snug text-fosco">
        Some todas as notas que você emitiu em {nomeDaCompetencia(competencia)}.
        O imposto (DAS) do mês seguinte sai desse valor.
      </p>
      <label className="mt-4 block">
        <Sobrescrito>Quanto faturou</Sobrescrito>
        <CampoDeValor valor={texto} aoMudar={setTexto} autoFocus />
      </label>
      {cents !== null && cents > 0 && (
        <Cartao className="mt-3 px-4 py-3">
          <p className="text-[0.9375rem] leading-snug text-grafite">
            O DAS fica em{" "}
            <b>{comCifrao(dasDe(cents, config.aliquotaPercent))}</b>, e vence em{" "}
            <b>{curta(vence)}</b>.
          </p>
        </Cartao>
      )}
      <Botao
        tipo="primario"
        disabled={cents === null || cents <= 0}
        onClick={() => {
          if (cents === null || cents <= 0) return;
          loja.confirmarFaturamento(competencia, cents);
          aoFechar();
        }}
        className="mt-4 w-full"
      >
        Confirmar faturamento
      </Botao>
    </Folha>
  );
}

const CHAVE_DO_ADIAMENTO = "lembrete-faturamento";

/**
 * O lembrete do dia 20: "confirme o faturamento". Só aparece quando há um mês
 * para confirmar, e "Depois" o esconde até amanhã.
 */
export function LembreteDoFaturamento({ agora }: { agora: string }) {
  const estado = useEstado();
  const [aberto, setAberto] = useState(false);
  const config = lerConfigDosImpostos(
    estado.ajustes[CHAVE_DOS_IMPOSTOS]?.valor,
  );
  if (!config) return null;
  if (estado.ajustes[CHAVE_DO_ADIAMENTO]?.valor === agora) return null;

  const confirmados = faturamentosConfirmados(estado.ajustes);
  const competencia = competenciaParaConfirmar(agora, confirmados);
  if (!competencia) return null;

  return (
    <>
      <section className="mb-5">
        <Cartao className="px-4 py-3">
          <p className="text-[0.9375rem] leading-snug text-grafite">
            Confirme o faturamento de <b>{nomeDaCompetencia(competencia)}</b>: o
            DAS que vence em {curta(vencimentoDoDas(competencia))} sai dele. Por
            enquanto o app estima{" "}
            <b>
              {comCifrao(
                dasDe(faturamentoPrevisto(config), config.aliquotaPercent),
              )}
            </b>
            .
          </p>
          <div className="mt-2 flex gap-2">
            <Botao tipo="primario" onClick={() => setAberto(true)}>
              Confirmar agora
            </Botao>
            <Botao
              onClick={() => loja.definirAjuste(CHAVE_DO_ADIAMENTO, hoje())}
            >
              Depois
            </Botao>
          </div>
        </Cartao>
      </section>
      {aberto && (
        <ConfirmarFaturamento
          competencia={competencia}
          config={config}
          aoFechar={() => setAberto(false)}
        />
      )}
    </>
  );
}
