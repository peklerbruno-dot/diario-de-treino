"use client";

import { useActionState, useEffect, useRef } from "react";
import { comentar } from "@/acoes/despesas";
import { BotaoEnviar } from "./formulario";

export function NovoComentario({ grupoId, despesaId }: { grupoId: string; despesaId: string }) {
  const [estado, agir] = useActionState(comentar, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.valores?.ok) form.current?.reset();
  }, [estado]);
  return (
    <form ref={form} action={agir} className="flex items-end gap-2 p-3">
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="despesaId" value={despesaId} />
      <label className="sr-only" htmlFor="comentario">Comentário</label>
      <textarea id="comentario" name="texto" rows={1} required maxLength={1000} placeholder="Escreva um comentário…" className="campo min-h-[48px] flex-1 resize-none py-3" />
      <BotaoEnviar className="botao min-h-[48px] px-4" espera="…">Enviar</BotaoEnviar>
      {estado?.erro && <p className="sr-only" role="alert">{estado.erro}</p>}
    </form>
  );
}
