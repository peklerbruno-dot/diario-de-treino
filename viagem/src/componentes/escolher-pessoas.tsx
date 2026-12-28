import { Avatar } from "./pecas";

/** As pessoas do grupo em bolinhas: um toque põe, outro tira. */
export function EscolherPessoas({ pessoas, euId, dentro, alternar }: {
  pessoas: { id: string; nome: string; cor: string; foto: string }[];
  euId: string;
  dentro: Record<string, boolean>;
  alternar: (id: string) => void;
}) {
  return (
    <ul className="grid grid-cols-5 gap-y-1">
      {pessoas.map((m) => {
        const sim = dentro[m.id] ?? false;
        return (
          <li key={m.id}>
            <button type="button" aria-pressed={sim} onClick={() => alternar(m.id)} className="flex w-full flex-col items-center gap-1 py-1.5">
              <span className={`relative rounded-full ${sim ? "" : "opacity-30 grayscale"}`}>
                <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={42} />
                {sim && <span aria-hidden className="absolute -bottom-0.5 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-realce text-[11px] font-bold text-realce-tinta ring-2 ring-cartao">✓</span>}
              </span>
              <span className={`w-full truncate text-center text-[13px] ${sim ? "font-semibold" : "text-fosco"}`}>{m.id === euId ? "Você" : m.nome.split(" ")[0]}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
