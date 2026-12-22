"use client";

import Link from "next/link";
import { Cartao, Titulo } from "@/componentes/pecas";
import {
  IconeAgenda,
  IconeAjustes,
  IconeAno,
  IconeBusca,
  IconeFixos,
  IconeImpostos,
} from "@/componentes/icones";

/**
 * O que não é de olhar com o celular na mão.
 *
 * A barra de baixo só comporta cinco nomes antes de virar uma fileira de
 * palavras cortadas, e o app passou de sete telas. A escolha do que fica na
 * barra não é por importância e sim por postura: Hoje, Mês, Totais e O que vem
 * se olham de pé, na fila do mercado. Ano, Fixos e Ajustes se olham sentado, e
 * um toque a mais não custa nada para quem já sentou.
 */
const DESTINOS = [
  {
    href: "/buscar",
    Icone: IconeBusca,
    titulo: "Buscar",
    descricao: "Achar um lançamento antigo.",
  },
  {
    href: "/ano",
    Icone: IconeAno,
    titulo: "Ano",
    descricao: "Os doze meses e como o ano fecha.",
  },
  {
    href: "/agenda",
    Icone: IconeAgenda,
    titulo: "O que vem",
    descricao: "O que já está marcado para a frente.",
  },
  {
    href: "/impostos",
    Icone: IconeImpostos,
    titulo: "Impostos da empresa",
    descricao: "DAS, DARF e taxa anual.",
  },
  {
    href: "/fixos",
    Icone: IconeFixos,
    titulo: "Fixos",
    descricao: "O que se repete todo mês.",
  },
  {
    href: "/ajustes",
    Icone: IconeAjustes,
    titulo: "Ajustes",
    descricao: "Categorias, cartão, backup, atalho.",
  },
];

export function TelaDoMais() {
  return (
    <div>
      <Titulo>Mais</Titulo>

      <Cartao className="mt-4 px-4 py-1">
        {DESTINOS.map(({ href, Icone, titulo, descricao }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-[56px] items-center gap-3.5 border-b border-linha py-3 last:border-b-0"
          >
            <span className="text-grafite">
              <Icone />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[1rem] font-semibold">{titulo}</span>
              <span className="block truncate text-[0.8125rem] text-fosco">
                {descricao}
              </span>
            </span>
            <span aria-hidden className="shrink-0 text-[1.125rem] text-fosco">
              ›
            </span>
          </Link>
        ))}
      </Cartao>
    </div>
  );
}
