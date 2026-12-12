"use client";

import { Subtitulo } from "./pecas";
import { useEstado } from "./usar-loja";
import { gerarPrevisao } from "@/lib/calculo";
import { hoje, partesDaData } from "@/lib/datas";
import { fixosVivos, loja } from "@/lib/loja";

/**
 * A estimativa de gasto por dia (os R$ 60). É um fixo do tipo Diário: ligar e
 * desligar aqui é ligar e desligar esse fixo, e a previsão futura some ou volta
 * sozinha. Quem gasta no cartão e lança cada compra não precisa dela.
 */
export function PrevisaoDoDia() {
  const estado = useEstado();
  const diarios = fixosVivos(estado).filter((f) => f.tipo === "DIARIO");
  // Estimativas que ainda vão chegar, de qualquer origem: um fixo, uma planilha
  // importada, uma sobra. É por elas que o botão aparece, e não só pelo fixo.
  const hojeStr = hoje();
  const estimativas = Object.values(estado.lancamentos).filter(
    (l) =>
      l.tipo === "DIARIO" && l.previsto && !l.apagadoEm && l.data >= hojeStr,
  );
  if (diarios.length === 0 && estimativas.length === 0) return null;
  const ligada =
    diarios.length > 0 ? diarios.some((f) => f.ativo !== false) : true;
  function trocar(liga: boolean) {
    const agora = hoje();
    for (const f of diarios) loja.salvarFixo({ ...f, ativo: liga });
    if (!liga) {
      // Além do fixo, some toda estimativa de gasto que ainda vai chegar, de
      // qualquer origem: uma sobra de um fixo antigo também é "os R$ 60".
      const quando = new Date().toISOString();
      loja.salvarVariosLancamentos(
        Object.values(estado.lancamentos)
          .filter(
            (l) =>
              l.tipo === "DIARIO" &&
              l.previsto &&
              !l.apagadoEm &&
              l.data >= agora,
          )
          .map((l) => ({
            ...l,
            fixoId: null,
            apagadoEm: quando,
            atualizadoEm: quando,
          })),
      );
    } else {
      // Ligar escreve a estimativa de novo, de hoje até o fim do ano que vem.
      loja.salvarVariosLancamentos(
        gerarPrevisao({
          fixos: diarios.map((f) => ({ ...f, ativo: true })),
          de: agora,
          ate: `${partesDaData(agora).ano + 1}-12-31`,
          existentes: Object.values(estado.lancamentos),
        }),
      );
    }
  }
  return (
    <section className="mt-6">
      <Subtitulo className="mb-2">Previsão do gasto do dia</Subtitulo>
      <div
        className="flex gap-2"
        role="group"
        aria-label="Previsão do gasto do dia"
      >
        {([true, false] as const).map((liga) => (
          <button
            key={String(liga)}
            type="button"
            aria-pressed={ligada === liga}
            onClick={() => trocar(liga)}
            className={`min-h-[44px] flex-1 rounded-full text-[0.9062rem] shadow-baixa ${
              ligada === liga
                ? "bg-heroi font-semibold text-heroi-tinta"
                : "bg-cartao text-tinta"
            }`}
          >
            {liga ? "Ligada" : "Desligada"}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[0.8125rem] leading-snug text-fosco">
        {ligada
          ? "Cada dia futuro conta uma estimativa de gasto (os R$ 60), até você lançar o de verdade."
          : "Só entra o que você lança. A Sobra e o dá por dia não descontam nenhuma estimativa."}
      </p>
    </section>
  );
}
