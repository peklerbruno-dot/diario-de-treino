"use client";

import { useActionState } from "react";
import { apagarGrupo, importarSplitwise, removerMembro, salvarCambios } from "@/acoes/grupos";
import { BotaoEnviar, Formulario } from "./formulario";
import { Aviso } from "./pecas";
import { LISTA_DE_MOEDAS } from "@/lib/dinheiro";

export function FormularioDeCambio({ grupoId, moedaBase, cambios }: { grupoId: string; moedaBase: string; cambios: Record<string, number> }) {
  return (
    <Formulario acao={salvarCambios} botao="Salvar câmbio">
      {(e) => (
        <>
          {e?.valores?.ok && <Aviso tom="ok">Câmbio salvo.</Aviso>}
          <input type="hidden" name="grupoId" value={grupoId} />
          <p className="text-[14px] text-fosco">Quanto vale 1 de cada moeda em {moedaBase}. É a sugestão para cada despesa nova — dá para ajustar em cada uma.</p>
          {LISTA_DE_MOEDAS.filter((m) => m !== moedaBase).map((m) => (
            <label key={m} className="flex items-center gap-3">
              <span className="w-20 font-medium">1 {m} =</span>
              <input name={`cambio_${m}`} inputMode="decimal" className="campo numero flex-1" defaultValue={cambios[m] != null ? String(cambios[m]).replace(".", ",") : ""} />
              <span className="text-fosco">{moedaBase}</span>
            </label>
          ))}
          <button name="buscar" value="1" className="botao-leve w-full">Buscar o câmbio de hoje</button>
        </>
      )}
    </Formulario>
  );
}

export function SairOuRemover({ grupoId, membroId, rotulo }: { grupoId: string; membroId: string; rotulo: string }) {
  const [estado, agir] = useActionState(removerMembro, null);
  return (
    <form action={agir}>
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="membroId" value={membroId} />
      <BotaoEnviar className="min-h-[44px] text-[14px] font-semibold text-vermelho" espera="…">{rotulo}</BotaoEnviar>
      {estado?.erro && <p className="text-[13px] text-ambar">{estado.erro}</p>}
    </form>
  );
}

export function ImportarSplitwise({ grupoId }: { grupoId: string }) {
  const [estado, agir] = useActionState(importarSplitwise, null);
  return (
    <form action={agir} className="space-y-3">
      <input type="hidden" name="grupoId" value={grupoId} />
      <p className="text-[14px] text-fosco">
        No Splitwise, abra o grupo → <strong>Ajustes</strong> → <strong>Exportar como planilha</strong>. Escolha o arquivo aqui: cada pessoa da planilha vira membro (ou casa com quem já tem o mesmo nome) e os saldos ficam iguais aos de lá.
      </p>
      <input type="file" name="arquivo" accept=".csv,text/csv" required className="block w-full text-[15px] file:mr-3 file:min-h-[44px] file:rounded-folha file:border-0 file:bg-realce-fraco file:px-4 file:font-semibold file:text-realce" />
      {estado?.erro && <Aviso tom="erro">{estado.erro}</Aviso>}
      {estado?.resumo && <Aviso tom="ok">✓ {estado.resumo}</Aviso>}
      <BotaoEnviar className="botao-leve w-full" espera="Importando…">Importar do Splitwise</BotaoEnviar>
    </form>
  );
}

export function ApagarGrupo({ grupoId, nome }: { grupoId: string; nome: string }) {
  return (
    <Formulario acao={apagarGrupo} botao="Apagar o grupo para sempre">
      {() => (
        <>
          <input type="hidden" name="grupoId" value={grupoId} />
          <p className="text-[14px] text-fosco">Apaga o grupo, as despesas e os acertos de todo mundo. Não tem volta. Para confirmar, digite <strong>{nome}</strong>.</p>
          <input name="confirmacao" required className="campo" autoComplete="off" aria-label="Nome do grupo" />
        </>
      )}
    </Formulario>
  );
}
