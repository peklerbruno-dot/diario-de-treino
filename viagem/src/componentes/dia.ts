"use client";

import { useEffect } from "react";

/**
 * O dia de quem está lançando, e não o do servidor: no México, às dez da
 * noite, em São Paulo já é amanhã, e o formulário não mostra a data.
 */
export function useDiaDoCelular(ligado: boolean, mudar: (dia: string) => void) {
  useEffect(() => {
    if (!ligado) return;
    const d = new Date();
    mudar([d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"));
  }, [ligado, mudar]);
}
