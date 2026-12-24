import Link from "next/link";

/** No alto de "Lançar": um gasto do grupo ou alguém pagando alguém. */
export function TipoDeLancamento({ grupoId, ativo }: { grupoId: string; ativo: "gasto" | "pagamento" }) {
  const opcoes = [
    { chave: "gasto", nome: "Foi um gasto", dica: "Jantar, mercado, hotel", href: `/g/${grupoId}/nova` },
    { chave: "pagamento", nome: "Alguém pagou alguém", dica: "Um Pix para quitar dívida", href: `/g/${grupoId}/acertar?novo=1` },
  ];
  return (
    <nav className="mb-4 grid grid-cols-2 gap-2" aria-label="O que você quer lançar?">
      {opcoes.map((o) => (
        <Link
          key={o.chave}
          href={o.href}
          replace
          aria-current={ativo === o.chave ? "page" : undefined}
          className={`rounded-folha border px-3 py-2.5 ${ativo === o.chave ? "border-realce bg-realce-fraco" : "border-regua bg-cartao"}`}
        >
          <span className={`block text-[15px] font-semibold leading-snug ${ativo === o.chave ? "text-realce" : "text-tinta"}`}>{o.nome}</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-fosco">{o.dica}</span>
        </Link>
      ))}
    </nav>
  );
}
