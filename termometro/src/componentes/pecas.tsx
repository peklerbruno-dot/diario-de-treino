"use client";

import Link from "next/link";

import { useEffect, useId, useRef } from "react";
import { comCifrao } from "@/lib/dinheiro";

/** O cartão branco que flutua sobre o fundo. É a única caixa do app. */
export function Cartao({
  children,
  className = "",
  escuro,
}: {
  children: React.ReactNode;
  className?: string;
  /** O cartão preto do saldo: um por tela, no que mais importa. */
  escuro?: boolean;
}) {
  return (
    <div
      className={`rounded-cartao shadow-cartao ${
        escuro ? "bg-heroi text-heroi-tinta" : "bg-cartao"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/** O rótulo pequeno em maiúsculas que encabeça um bloco. */
export function Sobrescrito({
  children,
  escuro,
  className = "",
}: {
  children: React.ReactNode;
  escuro?: boolean;
  className?: string;
}) {
  return (
    <p
      className={`sobrescrito ${escuro ? "!text-heroi-fosco" : ""} ${className}`}
    >
      {children}
    </p>
  );
}

/**
 * A volta para a tela de cima. No iPhone, com o app na tela inicial, não existe
 * o voltar do navegador: sem isto, a saída de Buscar ou Fixos era rolar até o
 * fim e tocar em Mais. No computador a barra do lado já faz esse papel.
 */
export function Voltar({ para, nome }: { para: string; nome: string }) {
  return (
    <Link
      href={para}
      className="-ml-1 mb-1 inline-flex min-h-[44px] items-center gap-1 px-1 text-[0.9375rem] font-medium text-grafite lg:hidden"
    >
      <span aria-hidden className="text-[1.25rem] leading-none">
        ‹
      </span>
      {nome}
    </Link>
  );
}

export function Titulo({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h1
      className={`font-titulo text-[1.875rem] font-extrabold tracking-[-0.02em] ${className}`}
    >
      {children}
    </h1>
  );
}

export function Subtitulo({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={`font-titulo text-[1.1875rem] font-bold tracking-[-0.01em] ${className}`}
    >
      {children}
    </h2>
  );
}

/** Um número de dinheiro, com o sinal quando ele quer dizer alguma coisa. */
export function Dinheiro({
  cents,
  papel = "neutro",
  tamanho = "normal",
  className = "",
}: {
  cents: number;
  papel?: "neutro" | "entrada" | "saida" | "diario" | "credito" | "saldo";
  tamanho?: "normal" | "grande" | "gigante";
  className?: string;
}) {
  const cor =
    papel === "entrada"
      ? "text-entrada"
      : papel === "saida"
        ? "text-saida"
        : papel === "diario"
          ? "text-diario"
          : papel === "credito"
            ? "text-credito"
            : papel === "saldo"
              ? cents < 0
                ? "text-atencao"
                : ""
              : "";

  const corpo =
    tamanho === "gigante"
      ? "text-[2.375rem] leading-[1.05] font-bold tracking-[-0.025em]"
      : tamanho === "grande"
        ? "text-[1.3125rem] leading-tight font-semibold"
        : "text-[0.9375rem]";

  // O sinal é a segunda pista, além da cor: quem não distingue verde de
  // vermelho continua lendo a tela.
  const sinal =
    papel === "entrada"
      ? "+"
      : papel === "saida" || papel === "diario" || papel === "credito"
        ? "−"
        : "";

  return (
    <span
      className={`tabular shrink-0 whitespace-nowrap ${cor} ${corpo} ${className}`}
    >
      {sinal}
      {comCifrao(Math.abs(cents))}
    </span>
  );
}

/** A etiqueta arredondada: "hoje", "previsto". */
export function Selo({
  children,
  tom = "azul",
}: {
  children: React.ReactNode;
  tom?: "azul" | "quieto";
}) {
  const estilo =
    tom === "azul" ? "bg-saldo text-saldo-tinta" : "bg-linha text-grafite";
  return (
    <span
      className={`ml-1.5 inline-block rounded-full px-[7px] py-[2px] align-[1px] text-[0.75rem] font-semibold ${estilo}`}
    >
      {children}
    </span>
  );
}

export function Campo({
  rotulo,
  dica,
  children,
}: {
  rotulo: string;
  dica?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-[0.875rem] text-grafite">{rotulo}</span>
      {children}
      {dica && (
        <span className="mt-1 block text-[0.7812rem] text-fosco">{dica}</span>
      )}
    </label>
  );
}

/**
 * Campo de dinheiro simples, para os lugares em que se digita um número e
 * pronto — o saldo de abertura do ano, por exemplo. O lançamento do dia a dia
 * não usa este campo: usa o teclado do app, que tem a tecla de mais.
 *
 * Não é `type="number"`: no teclado em português a tecla decimal é a vírgula, e
 * um campo numérico descarta o que se digita com ela — "52,5" viraria vazio.
 */
export function CampoDeValor({
  valor,
  aoMudar,
  autoFocus,
  id,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  autoFocus?: boolean;
  id?: string;
}) {
  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      enterKeyHint="done"
      autoFocus={autoFocus}
      placeholder="R$"
      value={valor}
      onChange={(e) => aoMudar(e.target.value)}
      className="tabular mt-1.5 w-full rounded-folha border border-regua bg-cartao px-4 py-3 text-[1.3125rem] outline-none focus:border-saldo"
    />
  );
}

export function CampoDeTexto({
  valor,
  aoMudar,
  placeholder,
  maxLength,
  id,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  placeholder?: string;
  /** O servidor tem limites; o campo avisa antes, em vez de a fila travar depois. */
  maxLength?: number;
  id?: string;
}) {
  return (
    <input
      id={id}
      type="text"
      value={valor}
      maxLength={maxLength}
      placeholder={placeholder}
      // Quem não vê a tela só tem o placeholder para saber o que o campo pede.
      aria-label={placeholder}
      onChange={(e) => aoMudar(e.target.value)}
      className="mt-1.5 w-full rounded-folha border border-regua bg-cartao px-4 py-3 outline-none focus:border-saldo"
    />
  );
}

export function Botao({
  children,
  onClick,
  tipo = "secundario",
  disabled,
  submit,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tipo?: "primario" | "secundario" | "perigo";
  disabled?: boolean;
  submit?: boolean;
  className?: string;
}) {
  const estilo =
    tipo === "primario"
      ? "bg-heroi text-heroi-tinta font-semibold shadow-cartao"
      : tipo === "perigo"
        ? "bg-cartao text-atencao shadow-baixa"
        : "bg-cartao text-tinta shadow-baixa";

  return (
    <button
      type={submit ? "submit" : "button"}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-[46px] rounded-folha px-4 py-2.5 text-[1rem] disabled:opacity-50 ${estilo} ${className}`}
    >
      {children}
    </button>
  );
}

/** A setinha redonda que anda de mês em mês. */
export function Seta({
  rotulo,
  onClick,
  children,
}: {
  rotulo: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={onClick}
      className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-cartao text-[1.1875rem] text-grafite shadow-baixa"
    >
      {children}
    </button>
  );
}

/** A folha que sobe de baixo — o jeito do iPhone de pedir uma coisa de cada vez. */
export function Folha({
  titulo,
  aoFechar,
  rodape,
  children,
}: {
  titulo: string;
  aoFechar: () => void;
  /**
   * O que fica preso embaixo da folha, FORA da área que rola: o botão de
   * confirmar. Dentro da rolagem ele cobria o que estava por baixo (o teclado
   * de números, os chips); fora, a rolagem termina onde ele começa.
   */
  rodape?: React.ReactNode;
  children: React.ReactNode;
}) {
  const tituloId = useId();
  const caixa = useRef<HTMLDivElement>(null);
  // O fechar mais recente, lido na hora da tecla. Os pais passam `aoFechar`
  // como função nova a cada render, e um efeito dependente dela religava tudo
  // a cada publicação da loja — inclusive roubando o foco do campo em
  // digitação: o teclado do iPhone fechava no meio da nota.
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  const abertaEm = useRef(Date.now());

  useEffect(() => {
    // O foco entra na folha ao abrir e volta para quem a abriu ao fechar. Sem
    // isso o teclado e o leitor de tela continuavam presos na página de trás:
    // Tab passeava por botões invisíveis embaixo da cortina. UMA vez, na
    // abertura — nunca a cada render.
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus();
    document.body.style.overflow = "hidden";
    // No celular quem rola é a caixa #rolagem: ela também fica parada.
    const rolagem = document.getElementById("rolagem");
    if (rolagem) rolagem.style.overflowY = "hidden";
    return () => {
      document.body.style.overflow = "";
      if (rolagem) rolagem.style.overflowY = "";
      antes?.focus?.();
    };
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar.current();
      if (e.key === "Tab" && caixa.current) {
        const focaveis = caixa.current.querySelectorAll<HTMLElement>(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (focaveis.length === 0) return;
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        const dentro = caixa.current.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === primeiro || !dentro)) {
          e.preventDefault();
          ultimo.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === ultimo || !dentro)
        ) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Fechar"
        onClick={() => {
          // O segundo toque de um toque duplo cai na cortina que acabou de
          // aparecer por cima do botão — e fechava a folha no mesmo instante
          // em que ela abria. Nos primeiros 400 ms, a cortina não fecha nada.
          if (Date.now() - abertaEm.current > 400) aoFechar();
        }}
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
      />
      <div
        ref={caixa}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="relative flex max-h-[calc(100%-env(safe-area-inset-top,0px)-8px)] w-full max-w-2xl flex-col rounded-t-[24px] bg-papel"
      >
        <div
          className="min-h-0 flex-1 overflow-y-auto px-4 pt-3"
          style={{
            paddingBottom: rodape
              ? "12px"
              : "calc(env(safe-area-inset-bottom, 0px) + 18px)",
          }}
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-regua [@media(max-height:700px)]:hidden" />
          <div className="mb-4 flex items-center justify-between gap-3 [@media(max-height:700px)]:mb-2">
            <h2
              id={tituloId}
              className="font-titulo text-[1.3125rem] font-semibold tracking-tight"
            >
              {titulo}
            </h2>
            <button
              type="button"
              onClick={aoFechar}
              className="min-h-[44px] rounded-full bg-cartao px-4 text-[0.875rem] text-grafite shadow-baixa"
            >
              Fechar
            </button>
          </div>
          {children}
        </div>
        {rodape && (
          <div
            className="flex-none border-t border-linha bg-papel px-4 pt-3"
            style={{
              paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)",
            }}
          >
            {rodape}
          </div>
        )}
      </div>
    </div>
  );
}

/** Linha de rodapé: um rótulo à esquerda, um número à direita. */
export function Linha({
  rotulo,
  detalhe,
  children,
  forte,
}: {
  rotulo: string;
  detalhe?: string;
  children: React.ReactNode;
  forte?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-3 whitespace-nowrap border-b border-linha py-2.5 last:border-b-0 ${
        forte ? "font-semibold" : ""
      }`}
    >
      {/* O detalhe vai embaixo, e não ao lado: ao lado, "Entrada sua · sem
          repasse de fora" empurrava o valor e quebrava a cifra em duas linhas
          numa coluna estreita. Embaixo, o rótulo e o valor ficam na mesma
          linha, que é o que se lê. */}
      <span className="min-w-0 text-[0.875rem] text-grafite">
        {rotulo}
        {detalhe && (
          <span className="block text-[0.75rem] leading-snug text-fosco">
            {detalhe}
          </span>
        )}
      </span>
      {children}
    </div>
  );
}

export function Aviso({
  children,
  tom = "neutro",
}: {
  children: React.ReactNode;
  tom?: "neutro" | "atencao";
}) {
  return (
    <div
      className={`rounded-folha p-3.5 text-[0.9062rem] leading-relaxed shadow-baixa ${
        tom === "atencao"
          ? "bg-cartao text-tinta ring-1 ring-atencao"
          : "bg-cartao text-grafite"
      }`}
    >
      {children}
    </div>
  );
}
