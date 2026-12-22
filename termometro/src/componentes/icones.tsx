/**
 * Os ícones da navegação. Desenhados aqui, em traço, para não trazer uma
 * biblioteca inteira por causa de meia dúzia de desenhos — e para que a
 * espessura do traço combine com a do resto da tela.
 *
 * São decorativos: quem lê por leitor de tela ouve o nome da aba, que está
 * escrito ao lado.
 */
function Traco({ children }: { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const IconeMes = () => (
  <Traco>
    <rect x="3" y="4" width="18" height="17" rx="3" />
    <path d="M3 9h18M8 13h8M8 17h5" />
  </Traco>
);

export const IconeAno = () => (
  <Traco>
    <path d="M4 18l5-6 4 3 7-8" />
    <path d="M4 21h17" />
  </Traco>
);

export const IconeFixos = () => (
  <Traco>
    <path d="M4 7h16M4 12h16M4 17h10" />
    <circle cx="17.5" cy="17" r="2.5" />
  </Traco>
);

/** Impostos: uma guia de papel com a borda de baixo picotada. */
export const IconeImpostos = () => (
  <Traco>
    <path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z" />
    <path d="M9 8h6M9 12h6" />
  </Traco>
);

export const IconeAjustes = () => (
  <Traco>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 3v2.2M12 18.8V21M21 12h-2.2M5.2 12H3M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6M18.4 18.4l-1.6-1.6M7.2 7.2L5.6 5.6" />
  </Traco>
);

/** O que vem: uma seta que aponta adiante, até a parede do fim do ano. */
export const IconeAgenda = () => (
  <Traco>
    <path d="M3 12h12" />
    <path d="m11 8 4 4-4 4" />
    <path d="M20 5v14" />
  </Traco>
);

/** Totais: três barras de tamanhos diferentes, que é o desenho da tela. */
export const IconeTotais = () => (
  <Traco>
    <path d="M4 7h14M4 12h9M4 17h5" />
  </Traco>
);

/** Crédito: um cartão com a tarja. */
export const IconeCredito = () => (
  <Traco>
    <rect x="3" y="5.5" width="18" height="13" rx="3" />
    <path d="M3 10h18M7 15h4" />
  </Traco>
);

/** Mais: as reticências de sempre. */
export const IconeMais = () => (
  <Traco>
    <circle cx="5" cy="12" r="1.3" />
    <circle cx="12" cy="12" r="1.3" />
    <circle cx="19" cy="12" r="1.3" />
  </Traco>
);

/** Buscar: a lupa de sempre. */
export const IconeBusca = () => (
  <Traco>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.2-4.2" />
  </Traco>
);
