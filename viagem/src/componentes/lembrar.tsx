"use client";

import { useState } from "react";
import { lembrar } from "@/acoes/acertos";

/**
 * "Lembrar": um aviso no celular de quem deve, e — porque nem todo mundo liga
 * os avisos — a mensagem pronta para o WhatsApp, com o Pix copia-e-cola.
 */
export function Lembrar({
  grupoId,
  devedorId,
  devedorNome,
  valor,
  valorTexto,
  grupoNome,
  codigoPix,
  link,
}: {
  grupoId: string;
  devedorId: string;
  devedorNome: string;
  valor: number;
  valorTexto: string;
  grupoNome: string;
  codigoPix: string | null;
  link: string;
}) {
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | string>("");
  const mensagem = [
    `Oi, ${devedorNome}! No grupo “${grupoNome}”, ficou ${valorTexto} pra você me passar.`,
    codigoPix ? `\nPix copia e cola:\n${codigoPix}` : "",
    `\nDetalhes: ${link}`,
  ].join("\n");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={estado === "enviando" || estado === "ok"}
        onClick={async () => {
          setEstado("enviando");
          const r = await lembrar(grupoId, devedorId, valor).catch(() => ({ ok: false, erro: "Sem conexão." }));
          setEstado(r.ok ? "ok" : (r.erro ?? "Não deu."));
        }}
        className="botao-suave min-h-[40px] px-3 text-[14px]"
      >
        {estado === "ok" ? "Lembrado ✓" : estado === "enviando" ? "…" : "🔔 Lembrar"}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-pilula bg-[#e7f8ee] px-3 text-[14px] font-semibold text-[#0b6b3a] dark:bg-[#0f2a1c] dark:text-[#5fe39a]"
      >
        WhatsApp
      </a>
      {estado && estado !== "ok" && estado !== "enviando" && <span className="w-full text-[13px] text-ambar">{estado}</span>}
    </div>
  );
}
