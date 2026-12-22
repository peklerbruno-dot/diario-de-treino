"use client";

import { useState } from "react";
import {
  ConfirmarFaturamento,
  faturamentosConfirmados,
} from "@/componentes/confirmar-faturamento";
import {
  Botao,
  Cartao,
  CampoDeValor,
  Sobrescrito,
  Subtitulo,
  Titulo,
  Voltar,
} from "@/componentes/pecas";
import { useEstado } from "@/componentes/usar-loja";
import { curta, hoje, mesesDepois, nomeDoMes, partesDaData } from "@/lib/datas";
import { aoReal, comCifrao, paraCentavos, paraOTeclado } from "@/lib/dinheiro";
import {
  CHAVE_DOS_IMPOSTOS,
  CONFIG_INICIAL,
  competenciaDe,
  dasDe,
  faturamentoPrevisto,
  guiasDosImpostos,
  lerConfigDosImpostos,
  nomeDaCompetencia,
  notaDaGuia,
  type ConfigDosImpostos,
} from "@/lib/impostos";
import { loja } from "@/lib/loja";

/**
 * Os impostos da empresa, em linguagem simples.
 *
 * Você diz quanto costuma faturar (as notas que são sempre iguais, e a que
 * varia); o app calcula o DAS (6% do faturamento do mês anterior), põe o DARF
 * e a taxa anual nos dias certos (com dia útil e feriado) e escreve tudo como
 * Débito/Pix previsto. No dia 20, quando as notas fecham, você confirma o
 * faturamento de verdade e o DAS do mês seguinte deixa de ser estimativa.
 */
export function TelaDosImpostos() {
  const estado = useEstado();
  const salva = lerConfigDosImpostos(estado.ajustes[CHAVE_DOS_IMPOSTOS]?.valor);
  const confirmados = faturamentosConfirmados(estado.ajustes);
  const agora = hoje();
  const [confirmando, setConfirmando] = useState<string | null>(null);

  if (!estado.carregado) return null;

  return (
    <div className="pb-4">
      <Voltar para="/mais" nome="Mais" />
      <Titulo>Impostos da empresa</Titulo>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-grafite">
        O DAS é uma porcentagem do que você faturou no <b>mês anterior</b>. Diga
        quanto costuma faturar e o app já deixa a previsão pronta; no dia 20,
        quando as notas fecham, você confirma o valor de verdade e a previsão
        vira exata.
      </p>

      <Formulario salva={salva} />

      {salva && (
        <>
          <section className="mt-7">
            <Subtitulo className="mb-2">Confirmar o faturamento</Subtitulo>
            <Cartao className="px-4 py-1">
              {meses(agora).map((c) => {
                const valor = confirmados[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setConfirmando(c)}
                    className="flex min-h-[44px] w-full items-baseline justify-between gap-3 border-b border-linha py-2.5 text-left last:border-b-0"
                  >
                    <span className="text-[0.9375rem]">
                      Faturamento de {nomeDaCompetencia(c)}
                    </span>
                    {valor ? (
                      <span className="tabular text-[0.9375rem] font-semibold">
                        {comCifrao(valor)}
                      </span>
                    ) : (
                      <span className="text-[0.8125rem] text-fosco">
                        confirmar
                      </span>
                    )}
                  </button>
                );
              })}
            </Cartao>
          </section>

          <Proximas config={salva} confirmados={confirmados} agora={agora} />
        </>
      )}

      {confirmando && salva && (
        <ConfirmarFaturamento
          competencia={confirmando}
          config={salva}
          inicialCents={confirmados[confirmando]}
          aoFechar={() => setConfirmando(null)}
        />
      )}
    </div>
  );
}

/** Este mês e os dois anteriores: de onde vêm os DAS dos próximos vencimentos. */
function meses(agora: string): string[] {
  const primeiro = `${competenciaDe(agora)}-01`;
  return [0, -1, -2].map((k) => competenciaDe(mesesDepois(primeiro, k)));
}

function Formulario({ salva }: { salva: ConfigDosImpostos | null }) {
  const inicial = salva ?? CONFIG_INICIAL;
  const [fixas, setFixas] = useState(
    inicial.notasFixasCents.map((c) => paraOTeclado(c)),
  );
  const [variavel, setVariavel] = useState(
    paraOTeclado(inicial.notaVariavelCents),
  );
  const [aliquota, setAliquota] = useState(
    String(inicial.aliquotaPercent).replace(".", ","),
  );
  const [darf, setDarf] = useState(
    inicial.darfCents ? paraOTeclado(inicial.darfCents) : "",
  );
  const [taxa, setTaxa] = useState(
    inicial.taxaAnual.cents ? paraOTeclado(inicial.taxaAnual.cents) : "",
  );
  const [taxaMes, setTaxaMes] = useState(inicial.taxaAnual.mes);
  const [taxaDia, setTaxaDia] = useState(String(inicial.taxaAnual.dia));
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  const centsDe = (t: string): number | null =>
    t.trim() ? paraCentavos(t) : 0;
  const fixasCents = fixas.map(centsDe);
  const variavelCents = centsDe(variavel);
  const previsto =
    fixasCents.reduce<number>((t, n) => t + (n ?? 0), 0) + (variavelCents ?? 0);
  const aliq = Number(aliquota.replace(",", "."));

  function salvar() {
    const darfCents = centsDe(darf);
    const taxaCents = centsDe(taxa);
    if (fixasCents.some((n) => n === null) || variavelCents === null) {
      setErro("Confira os valores das notas: tem algum que não é número.");
      return;
    }
    if (!(aliq > 0 && aliq <= 40)) {
      setErro("A alíquota é uma porcentagem, como 6.");
      return;
    }
    if (darfCents === null || taxaCents === null) {
      setErro("Confira o DARF e a taxa anual.");
      return;
    }
    setErro(null);
    loja.salvarImpostos({
      notasFixasCents: fixasCents
        .filter((n): n is number => !!n && n > 0)
        .map(aoReal),
      notaVariavelCents: aoReal(variavelCents),
      aliquotaPercent: aliq,
      darfCents: aoReal(darfCents),
      taxaAnual: {
        cents: aoReal(taxaCents),
        mes: taxaMes,
        dia: Math.min(28, Math.max(1, Number(taxaDia) || 10)),
      },
    });
    setSalvo(true);
  }

  return (
    <Cartao className="mt-5 px-4 py-4">
      <Sobrescrito>Quanto você costuma faturar por mês</Sobrescrito>
      <p className="mt-1 text-[0.8125rem] leading-snug text-fosco">
        Notas que são sempre do mesmo valor:
      </p>
      {fixas.map((f, i) => (
        <div key={i} className="mt-1 flex items-center gap-2">
          <div className="flex-1">
            <CampoDeValor
              valor={f}
              aoMudar={(v) =>
                setFixas((l) => l.map((x, k) => (k === i ? v : x)))
              }
            />
          </div>
          <button
            type="button"
            aria-label="Tirar esta nota"
            onClick={() => setFixas((l) => l.filter((_, k) => k !== i))}
            className="mt-1.5 min-h-[44px] min-w-[44px] rounded-full bg-papel text-[1.1rem] text-grafite"
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setFixas((l) => [...l, ""])}
        className="mt-2 min-h-[44px] text-[0.9375rem] underline"
      >
        + outra nota fixa
      </button>

      <p className="mt-4 text-[0.8125rem] leading-snug text-fosco">
        Nota que varia (um valor médio):
      </p>
      <CampoDeValor valor={variavel} aoMudar={setVariavel} />

      <p className="mt-4 text-[0.9375rem] text-grafite">
        Faturamento previsto por mês:{" "}
        <b className="tabular">{comCifrao(previsto)}</b>
      </p>
      {aliq > 0 && aliq <= 40 && (
        <p className="mt-1 text-[0.9375rem] text-grafite">
          DAS previsto:{" "}
          <b className="tabular">{comCifrao(dasDe(previsto, aliq))}</b> por mês
        </p>
      )}

      <div className="mt-5 border-t border-linha pt-4">
        <Sobrescrito>As guias</Sobrescrito>
        <label className="mt-2 block">
          <span className="text-[0.8125rem] text-fosco">
            DAS: porcentagem do faturamento do mês anterior
          </span>
          <input
            inputMode="decimal"
            value={aliquota}
            onChange={(e) =>
              setAliquota(e.target.value.replace(/[^\d,.]/g, "").slice(0, 5))
            }
            className="tabular mt-1 w-full rounded-folha border border-regua bg-cartao px-3 py-3 text-[1.0625rem] outline-none focus:border-saldo"
          />
        </label>
        <label className="mt-3 block">
          <span className="text-[0.8125rem] text-fosco">
            DARF Unificado: valor de todo mês (deixe vazio se não tem)
          </span>
          <CampoDeValor valor={darf} aoMudar={setDarf} />
        </label>
        <label className="mt-3 block">
          <span className="text-[0.8125rem] text-fosco">
            Taxa anual, uma vez por ano (opcional)
          </span>
          <CampoDeValor valor={taxa} aoMudar={setTaxa} />
        </label>
        {taxa.trim() !== "" && (
          <div className="mt-2 flex items-center gap-2 text-[0.9375rem] text-grafite">
            vence em
            <select
              value={taxaMes}
              onChange={(e) => setTaxaMes(Number(e.target.value))}
              className="rounded-folha border border-regua bg-cartao px-2 py-2"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {nomeDoMes(m).toLowerCase()}
                </option>
              ))}
            </select>
            dia
            <input
              inputMode="numeric"
              value={taxaDia}
              onChange={(e) =>
                setTaxaDia(e.target.value.replace(/\D/g, "").slice(0, 2))
              }
              className="tabular w-16 rounded-folha border border-regua bg-cartao px-2 py-2"
            />
          </div>
        )}
      </div>

      <p className="mt-4 text-[0.78rem] leading-snug text-fosco">
        Todas vencem no dia 20: o DAS vai para o próximo dia útil quando o dia
        20 cai no fim de semana ou feriado, e o DARF volta para o dia útil
        anterior. São sempre Débito/Pix. A porcentagem de 6% vale enquanto a
        empresa fica na primeira faixa do Simples; se o faturamento dos últimos
        12 meses passar de R$ 180 mil, confirme a alíquota com o contador.
      </p>
      {erro && <p className="mt-2 text-[0.8125rem] text-atencao">{erro}</p>}
      <Botao tipo="primario" onClick={salvar} className="mt-3 w-full">
        {salva ? "Salvar e atualizar a previsão" : "Salvar e criar a previsão"}
      </Botao>
      {salvo && (
        <p className="mt-2 text-[0.8125rem] text-grafite">
          Pronto: as guias dos próximos 12 meses estão previstas em Débito/Pix.
        </p>
      )}
    </Cartao>
  );
}

function Proximas({
  config,
  confirmados,
  agora,
}: {
  config: ConfigDosImpostos;
  confirmados: Record<string, number>;
  agora: string;
}) {
  const guias = guiasDosImpostos({
    config,
    confirmados,
    de: agora,
    ate: mesesDepois(agora, 6),
  });
  if (guias.length === 0) return null;
  const ordenadas = [...guias].sort((a, b) =>
    a.vencimento.localeCompare(b.vencimento),
  );
  return (
    <section className="mt-7">
      <Subtitulo className="mb-2">Próximas guias</Subtitulo>
      <Cartao className="px-4 py-1">
        {ordenadas.map((g) => (
          <div
            key={g.chave}
            className="flex items-baseline justify-between gap-3 border-b border-linha py-2.5 last:border-b-0"
          >
            <span className="min-w-0 text-[0.9375rem]">
              {notaDaGuia(g)}
              <span className="ml-2 text-[0.78rem] text-fosco">
                vence {curta(g.vencimento)} (
                {String(partesDaData(g.vencimento).ano)})
              </span>
            </span>
            <span className="tabular shrink-0 text-[0.9375rem] font-semibold">
              {comCifrao(g.valorCents)}
            </span>
          </div>
        ))}
      </Cartao>
      <p className="mt-2 text-[0.78rem] leading-snug text-fosco">
        “Estimado” é com o faturamento previsto; quando você confirma o mês, o
        DAS dele vira o valor exato.
      </p>
    </section>
  );
}
