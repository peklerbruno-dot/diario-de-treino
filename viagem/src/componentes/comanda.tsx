import Link from "next/link";
import { formatar } from "@/lib/dinheiro";
import { Carimbo } from "./carimbo";

/**
 * A comanda: a tira de papel do saldo, com a borda picotada. É o único lugar
 * em que o app se veste de bar — o resto da tela fica liso.
 */
export function Comanda({
  rotulo,
  valor,
  moeda,
  linhas,
  topo,
  children,
  carimbar,
  explicacao,
}: {
  /** O que vem acima do valor: o nome do grupo, "No geral"… */
  rotulo: React.ReactNode;
  /** Positivo: te devem. Negativo: você deve. Zero: quite. */
  valor: number | Record<string, number>;
  moeda?: string;
  linhas?: React.ReactNode;
  topo?: React.ReactNode;
  children?: React.ReactNode;
  /** Mostrar o carimbo de PAGO caindo (logo depois de um acerto). */
  carimbar?: boolean;
  /** A tela que mostra de onde vem o saldo. */
  explicacao?: string;
}) {
  const valores = typeof valor === "number" ? (valor ? [[moeda ?? "BRL", valor] as const] : []) : Object.entries(valor).filter(([, v]) => v !== 0);
  const quite = valores.length === 0;
  return (
    <section className="comanda px-5 pb-5 pt-4" aria-label="Saldo">
      {topo}
      <div className="relative">
        <div className="text-[15px] text-grafite">{rotulo}</div>
        {quite ? (
          <p className="valor mt-1 text-[34px] leading-none text-tinta">Tudo quite</p>
        ) : (
          valores.map(([m, v]) => (
            <div key={m} className="mt-2">
              <p className={`text-[15px] font-semibold ${v > 0 ? "text-verde" : "text-laranja"}`}>{v > 0 ? "Te devem" : "Você deve"}</p>
              <p className={`valor text-[40px] leading-[1.05] ${v > 0 ? "text-verde" : "text-laranja"}`}>{formatar(Math.abs(v), m)}</p>
            </div>
          ))
        )}
        {(quite || carimbar) && (
          <span className="pointer-events-none absolute -top-4 right-0">
            <Carimbo verde={quite} cair={Boolean(carimbar)} />
          </span>
        )}
      </div>
      {linhas && <div className="mt-3 space-y-0.5 text-[15px] text-grafite">{linhas}</div>}
      {explicacao && (
        <Link href={explicacao} className="mt-1 inline-flex min-h-[44px] items-center text-[15px] font-semibold text-realce underline decoration-regua underline-offset-4">
          Entender esse valor
        </Link>
      )}
      {children && <div className={explicacao ? "mt-2" : "mt-4"}>{children}</div>}
    </section>
  );
}

export function AcoesDaComanda({ grupoId }: { grupoId: string }) {
  return (
    <div className="flex items-center gap-2">
      <Link href={`/g/${grupoId}/acertar`} className="botao min-h-[44px] flex-1 text-[15px]">Acertar</Link>
      <Link href={`/g/${grupoId}/saldos`} className="botao-leve min-h-[44px] flex-1 border-transparent bg-transparent text-[15px] text-realce">Saldos</Link>
      <Link href={`/g/${grupoId}/graficos`} className="botao-leve min-h-[44px] flex-1 border-transparent bg-transparent text-[15px] text-realce">Gráficos</Link>
    </div>
  );
}
