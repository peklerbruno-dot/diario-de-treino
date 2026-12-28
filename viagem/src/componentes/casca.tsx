"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const ICONES: Record<string, React.ReactNode> = {
  grupos: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.2a3.5 3.5 0 0 1 0 6.6M18.5 14.3A6.5 6.5 0 0 1 21.5 20" /></>,
  amigos: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  atividade: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
  conta: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3" /><path d="M6.2 18.4a7 7 0 0 1 11.6 0" /></>,
};

/** A barra de abas de baixo, como num app: Grupos, Amigos, Atividade e Conta. */
export function Navegacao({ novas }: { novas: number }) {
  const caminho = usePathname();
  // A casca não é refeita ao trocar de aba: quem já abriu a Atividade não
  // pode continuar vendo o mesmo número.
  const [vistas, setVistas] = useState(0);
  const naAtividade = caminho.startsWith("/atividade");
  useEffect(() => {
    if (naAtividade) setVistas(novas);
  }, [naAtividade, novas]);
  // Lançar é uma coisa só: sem abas, o formulário cabe na tela.
  if (caminho.startsWith("/g/") && LANCANDO.test(caminho)) return null;
  const abas = [
    { chave: "grupos", nome: "Grupos", href: "/", ativa: caminho === "/" || caminho.startsWith("/g/") || caminho.startsWith("/grupos") },
    { chave: "amigos", nome: "Amigos", href: "/amigos", ativa: caminho.startsWith("/amigos") },
    { chave: "atividade", nome: "Atividade", href: "/atividade", ativa: caminho.startsWith("/atividade") },
    { chave: "conta", nome: "Conta", href: "/conta", ativa: caminho.startsWith("/conta") },
  ];
  return (
    <nav className="abas fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-cartao backdrop-blur-xl" aria-label="Seções">
      <ul className="mx-auto flex max-w-xl">
        {abas.map((a) => (
          <li key={a.chave} className="flex-1">
            <Link
              href={a.href}
              aria-current={a.ativa ? "page" : undefined}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${a.ativa ? "text-realce" : "text-fosco"}`}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={a.ativa ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {ICONES[a.chave]}
              </svg>
              {a.nome}
              {a.chave === "atividade" && novas > 0 && novas !== vistas && !naAtividade && (
                <span className="absolute right-[calc(50%-22px)] top-1.5 min-w-[18px] rounded-full bg-laranja px-1 text-center text-[11px] font-bold leading-[18px] text-white">
                  {novas > 99 ? "99+" : novas}
                  <span className="sr-only"> novas</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const LANCANDO = /\/(nova|editar|acertar)$/;

/** O botão flutuante de "+ Lançar". Dentro de um grupo, lança nele; fora, pergunta onde. */
export function BotaoNovaDespesa() {
  const caminho = usePathname();
  const grupo = caminho.match(/^\/g\/([^/]+)/)?.[1];
  if (LANCANDO.test(caminho) || caminho.endsWith("/amigo-oculto") || caminho.startsWith("/conta") || caminho === "/nova") return null;
  return (
    <Link
      href={grupo ? `/g/${grupo}/nova` : "/nova"}
      className="acima-das-abas fixed right-4 z-30 inline-flex h-14 items-center gap-2 rounded-pilula bg-realce pl-4 pr-5 text-[16px] font-bold text-realce-tinta shadow-flutua active:scale-[0.97] sm:right-[calc(50%-17rem)]"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
      Lançar
    </Link>
  );
}
