"use client";

import { useState } from "react";
import { gerarLinkDeSenha } from "@/acoes/grupos";

/** O admin gera o link de nova senha de alguém e manda pelo WhatsApp ou copia. */
export function LinkDeSenha({ grupoId, membroId, nome }: { grupoId: string; membroId: string; nome: string }) {
  const [estado, setEstado] = useState<{ link?: string; erro?: string; carregando?: boolean; copiado?: boolean }>({});
  if (estado.link) {
    const mensagem = `Oi, ${nome}! Este é o link para você criar uma senha nova no Racha (vale 48 h, uma vez só):\n${estado.link}`;
    return (
      <div className="w-full space-y-2 rounded-folha bg-realce-fraco p-3 text-[14px]">
        <p>Link de nova senha de {nome}, válido por 48 horas:</p>
        <div className="flex flex-wrap gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noreferrer" className="botao min-h-[40px] px-4 text-[14px]">Mandar no WhatsApp</a>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(estado.link!).catch(() => {});
              setEstado((e) => ({ ...e, copiado: true }));
            }}
            className="botao-leve min-h-[40px] px-4 text-[14px]"
          >
            {estado.copiado ? "Copiado" : "Copiar link"}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <button
        type="button"
        disabled={estado.carregando}
        onClick={async () => {
          setEstado({ carregando: true });
          const r = await gerarLinkDeSenha(grupoId, membroId).catch(() => ({ erro: "Sem conexão agora." }));
          setEstado(r);
        }}
        className="min-h-[44px] text-[14px] font-semibold text-realce"
      >
        {estado.carregando ? "Gerando…" : "Gerar link de nova senha"}
      </button>
      {estado.erro && <p className="text-[13px] text-ambar">{estado.erro}</p>}
    </div>
  );
}
