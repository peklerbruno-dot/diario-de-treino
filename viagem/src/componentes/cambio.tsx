"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cambioDoCartao, formatar, formatarCambio, lerValor, LISTA_DE_MOEDAS } from "@/lib/dinheiro";

/**
 * Quanto um valor em outra moeda vale na do grupo. O normal é o câmbio do
 * grupo, sem nada a preencher; quem sabe quanto saiu do cartão diz o valor, e
 * não o câmbio, que ninguém sabe de cabeça. Vale só para este lançamento.
 */
export function CampoDeCambio({ grupoId, moeda, moedaBase, cambios, valor, cambio, aoMudar, pagamento = false }: {
  grupoId: string;
  moeda: string;
  moedaBase: string;
  cambios: Record<string, number>;
  /** Em centavos de `moeda`. */
  valor: number;
  /** Zero: ainda não dá para converter. */
  cambio: number;
  aoMudar: (cambio: number) => void;
  /** Um acerto entre duas pessoas, e não um gasto no cartão. */
  pagamento?: boolean;
}) {
  const doGrupo = cambios[moeda] ?? 0;
  const [aberto, setAberto] = useState(false);
  const [cobradoTexto, setCobradoTexto] = useState("");
  // Só moedas que o grupo sabe converter: a dele e as que têm câmbio salvo.
  const opcoes = LISTA_DE_MOEDAS.filter((m) => m !== moeda && (m === moedaBase || cambios[m] > 0));
  const [cobradoEm, setCobradoEm] = useState<string>(!pagamento && opcoes.includes("USD") ? "USD" : moedaBase);
  const cobrado = lerValor(cobradoTexto) ?? 0;
  const taxa = cobradoEm === moedaBase ? 1 : (cambios[cobradoEm] ?? 0);

  // Com o valor do cartão, o câmbio acompanha os dois números enquanto se digita.
  useEffect(() => {
    if (cobrado > 0) aoMudar(cambioDoCartao(valor, cobrado, taxa));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cobrado, taxa, valor]);

  const proprio = cambio > 0 && cambio !== doGrupo;
  function voltar() {
    setAberto(false);
    setCobradoTexto("");
    aoMudar(doGrupo);
  }

  return (
    <div className="rounded-folha bg-linha p-3 text-[15px]">
      <input type="hidden" name="cambio" value={cambio > 0 ? String(cambio) : ""} />
      {cambio > 0 ? (
        <p>
          {valor > 0 && <strong className="numero">= {formatar(Math.round(valor * cambio), moedaBase)}</strong>}
          <span className="block text-[14px] text-grafite">
            {proprio ? "Câmbio só deste lançamento" : "Câmbio do grupo"}: 1 {moeda} = {formatarCambio(cambio)} {moedaBase}
          </span>
        </p>
      ) : (
        <p className="text-[14px] text-grafite">
          {doGrupo > 0 ? `Escreva acima o valor em ${moeda}.` : (
            <>O grupo ainda não tem câmbio para {moeda}. Salve em <Link href={`/g/${grupoId}/ajustes#cambio`} className="font-semibold text-realce underline underline-offset-2">Ajustes</Link> ou diga aqui quanto deu.</>
          )}
        </p>
      )}

      {(aberto || !doGrupo) && (
        <div className="mt-3">
          <span className="rotulo" id="rotulo-cobrado">{pagamento ? "Quanto isso valeu?" : "Quanto o cartão cobrou?"}</span>
          <div className="flex gap-2">
            <select aria-label="Moeda cobrada" className="rounded-folha border border-regua bg-cartao px-2 text-[16px] font-semibold" value={cobradoEm} onChange={(e) => setCobradoEm(e.target.value)}>
              {opcoes.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <input aria-labelledby="rotulo-cobrado" inputMode="decimal" className="campo numero min-w-0 flex-1" value={cobradoTexto} onChange={(e) => { setCobradoTexto(e.target.value); if (!lerValor(e.target.value)) aoMudar(doGrupo); }} placeholder="0,00" />
          </div>
          {!pagamento && cobradoEm !== moedaBase && taxa > 0 && (
            <p className="mt-1 text-[13px] text-grafite">O {cobradoEm} entra pelo câmbio do grupo: {formatarCambio(taxa)} {moedaBase}.</p>
          )}
        </div>
      )}

      {doGrupo > 0 && (
        aberto || proprio ? (
          <button type="button" onClick={voltar} className="mt-1 min-h-[44px] text-left font-semibold text-realce underline underline-offset-4">Usar o câmbio do grupo</button>
        ) : (
          <button type="button" onClick={() => setAberto(true)} className="mt-1 min-h-[44px] text-left font-semibold text-realce underline underline-offset-4">
            {pagamento ? "Combinaram outro valor?" : "Sabe quanto o cartão cobrou?"}
          </button>
        )
      )}
    </div>
  );
}
