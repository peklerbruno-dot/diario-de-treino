import { Pagina } from "@/componentes/pecas";

/** Aparece na hora do toque, enquanto os dados do grupo chegam. */
export default function Carregando() {
  return (
    <Pagina abas>
      <div role="status" className="motion-safe:animate-pulse">
        <span className="sr-only">Carregando…</span>
        <div className="mb-6 mt-2 h-8 w-40 rounded-folha bg-linha" />
        <div className="cartao h-52" />
        <div className="mb-3 mt-8 h-5 w-32 rounded-folha bg-linha" />
        <div className="cartao divide-y divide-linha">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 p-4">
              <div className="h-11 w-11 shrink-0 rounded-folha bg-linha" />
              <div className="h-4 flex-1 rounded-folha bg-linha" />
              <div className="h-4 w-20 rounded-folha bg-linha" />
            </div>
          ))}
        </div>
      </div>
    </Pagina>
  );
}
