import Link from "next/link";
import { iniciais } from "@/lib/cores";
import { formatar } from "@/lib/dinheiro";

export function Aviso({ tom = "info", children }: { tom?: "info" | "erro" | "ok" | "atencao"; children: React.ReactNode }) {
  const cores = {
    info: "bg-realce-fraco text-tinta",
    erro: "bg-vermelho-fraco text-vermelho",
    ok: "bg-verde-fraco text-verde",
    atencao: "bg-ambar-fraco text-ambar",
  }[tom];
  return (
    <div role={tom === "erro" ? "alert" : "status"} className={`rounded-folha px-3.5 py-3 text-[15px] ${cores}`}>
      {children}
    </div>
  );
}

/** A foto do Google, quando houver; senão as iniciais na cor da pessoa. */
export function Avatar({ nome, cor, foto, tamanho = 36 }: { nome: string; cor: string; foto?: string; tamanho?: number }) {
  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={foto} alt="" width={tamanho} height={tamanho} referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={{ width: tamanho, height: tamanho }} />
    );
  }
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ background: cor, width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.38) }}
    >
      {iniciais(nome)}
    </span>
  );
}

export function Pilha({ pessoas, tamanho = 32, max = 5 }: { pessoas: { nome: string; cor: string; foto?: string }[]; tamanho?: number; max?: number }) {
  return (
    <span className="flex -space-x-1.5">
      {pessoas.slice(0, max).map((p, i) => (
        <span key={i} className="rounded-full ring-2 ring-cartao">
          <Avatar nome={p.nome} cor={p.cor} foto={p.foto} tamanho={tamanho} />
        </span>
      ))}
      {pessoas.length > max && (
        <span className="inline-flex items-center justify-center rounded-full bg-linha text-[11px] font-semibold text-grafite ring-2 ring-cartao" style={{ width: tamanho, height: tamanho }}>
          +{pessoas.length - max}
        </span>
      )}
    </span>
  );
}

export function Cabecalho({ titulo, subtitulo, voltar, acao }: { titulo: string; subtitulo?: React.ReactNode; voltar?: string; acao?: React.ReactNode }) {
  return (
    <header className="topo-seguro mb-5 flex items-start gap-2">
      {voltar && (
        <Link href={voltar} aria-label="Voltar" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-realce">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </Link>
      )}
      <div className="min-w-0 flex-1 pt-1.5">
        {titulo && <h1 className="font-titulo text-[28px] font-bold leading-tight tracking-tight">{titulo}</h1>}
        {subtitulo && <p className="mt-0.5 text-[15px] text-fosco">{subtitulo}</p>}
      </div>
      {acao}
    </header>
  );
}

export function Vazio({ emoji = "✨", titulo, children }: { emoji?: string; titulo: string; children?: React.ReactNode }) {
  return (
    <div className="cartao px-6 py-10 text-center">
      <div className="text-4xl" aria-hidden>{emoji}</div>
      <p className="mt-3 text-[17px] font-semibold">{titulo}</p>
      {children && <div className="mt-1.5 text-[15px] text-fosco">{children}</div>}
    </div>
  );
}

export function Secao({ titulo, acao, children }: { titulo: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <div className="mb-2.5 flex items-end justify-between gap-2 px-1">
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-fosco">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function Pagina({ children, abas = false }: { children: React.ReactNode; abas?: boolean }) {
  return <main className={`mx-auto max-w-xl px-4 pb-10 ${abas ? "com-abas" : ""}`}>{children}</main>;
}

/**
 * Um valor relativo a mim: positivo = te devem (verde), negativo = você deve
 * (laranja), zero = quite. Sempre com a palavra, nunca só a cor.
 */
export function Relacao({ valor, moeda, tamanho = "normal", rotulos }: {
  valor: number;
  moeda: string;
  tamanho?: "normal" | "grande" | "pequeno";
  rotulos?: { positivo: string; negativo: string; zero?: string };
}) {
  const r = rotulos ?? { positivo: "te devem", negativo: "você deve", zero: "quite" };
  const fonte = tamanho === "grande" ? "text-[26px]" : tamanho === "pequeno" ? "text-[14px]" : "text-[16px]";
  if (valor === 0) return <span className={`text-[14px] text-fosco`}>{r.zero ?? "quite"}</span>;
  const pos = valor > 0;
  return (
    <span className={`inline-flex flex-col items-end leading-tight ${pos ? "text-verde" : "text-laranja"}`}>
      <span className="text-[12px] font-medium">{pos ? r.positivo : r.negativo}</span>
      <span className={`numero font-bold ${fonte}`}>{formatar(Math.abs(valor), moeda)}</span>
    </span>
  );
}

/** O ícone redondo de categoria ou de grupo. */
export function Selo({ emoji, cor, tamanho = 44 }: { emoji: string; cor?: string; tamanho?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-[14px] bg-linha"
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.5), ...(cor ? { background: `${cor}22` } : {}) }}
    >
      {emoji}
    </span>
  );
}
