"use client";

/** Um botão de enviar que pergunta antes, para o que se perde num toque. */
export function BotaoConfirmar({ pergunta, className, rotulo, children }: { pergunta: string; className?: string; rotulo?: string; children: React.ReactNode }) {
  return (
    <button aria-label={rotulo} className={className} onClick={(e) => { if (!window.confirm(pergunta)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
