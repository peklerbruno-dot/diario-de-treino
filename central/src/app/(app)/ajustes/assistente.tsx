"use client";

import { useState, useTransition } from "react";
import { gerarChaveDoAssistente } from "../acoes";
import { Copiar } from "./iphone";

/**
 * A chave do assistente (o Claude numa tarefa agendada): com ela ele lê as
 * contas pela Central e deixa tarefas, rascunhos e o resumo do dia.
 */
export function ChaveDoAssistente({ chave, ultimoResumo }: { chave: string; ultimoResumo: string | null }) {
  const [pendente, comecar] = useTransition();
  const [mostrar, setMostrar] = useState(false);
  return (
    <div className="space-y-3 text-[15px] text-grafite">
      <p>
        Todo dia útil de manhã, o Claude lê os e-mails e as agendas das suas contas por aqui, põe no Hoje o que importa (com um resumo no
        topo), deixa rascunhos de resposta no Gmail e te avisa no celular. Ele não envia nada.
      </p>
      {ultimoResumo && <p className="text-[14px] text-fosco">Último resumo: {ultimoResumo}.</p>}
      {chave ? (
        <div className="flex flex-wrap items-center gap-2">
          <Copiar texto={chave} rotulo="Copiar a chave" />
          <button onClick={() => setMostrar((m) => !m)} className="text-[14px] text-fosco underline">
            {mostrar ? "esconder" : "ver"}
          </button>
          <button
            disabled={pendente}
            onClick={() => confirm("Trocar a chave? O assistente para de entrar até receber a nova.") && comecar(() => gerarChaveDoAssistente())}
            className="text-[14px] text-fosco underline disabled:opacity-40"
          >
            trocar
          </button>
          {mostrar && <code className="block w-full break-all rounded-lg bg-realce px-3 py-2 text-[13px]">{chave}</code>}
        </div>
      ) : (
        <button
          disabled={pendente}
          onClick={() => comecar(() => gerarChaveDoAssistente())}
          className="rounded-full bg-destaque px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Gerar a chave do assistente
        </button>
      )}
    </div>
  );
}
