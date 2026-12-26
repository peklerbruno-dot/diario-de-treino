"use client";

import { useActionState, useState } from "react";
import { apagarGrupo, importarSplitwise, removerMembro, salvarCambios } from "@/acoes/grupos";
import { BotaoEnviar, Formulario } from "./formulario";
import { Aviso } from "./pecas";
import { LISTA_DE_MOEDAS } from "@/lib/dinheiro";
import { lerSplitwise } from "@/lib/planilha";

export function FormularioDeCambio({ grupoId, moedaBase, cambios }: { grupoId: string; moedaBase: string; cambios: Record<string, number> }) {
  return (
    <Formulario acao={salvarCambios} botao="Salvar câmbio">
      {(e) => (
        <>
          {e?.valores?.ok && <Aviso tom="ok">Câmbio salvo.</Aviso>}
          <input type="hidden" name="grupoId" value={grupoId} />
          <p className="text-[14px] text-fosco">Vale para todo lançamento novo em outra moeda, e só muda aqui. O que já foi lançado não muda. Usam cartão internacional? Ponham o que o dólar custou de verdade, com IOF e taxas.</p>
          {LISTA_DE_MOEDAS.filter((m) => m !== moedaBase).map((m) => (
            <label key={m} className="flex items-center gap-3">
              <span className="w-20 font-medium">1 {m} =</span>
              <input name={`cambio_${m}`} inputMode="decimal" className="campo numero flex-1" defaultValue={cambios[m] != null ? String(cambios[m]).replace(".", ",") : ""} />
              <span className="text-fosco">{moedaBase}</span>
            </label>
          ))}
          <button name="buscar" value="1" className="botao-leve w-full" onClick={(ev) => { if (!window.confirm("Trocar o câmbio do grupo pelo comercial de hoje? Ele não inclui IOF nem taxas.")) ev.preventDefault(); }}>Usar o câmbio comercial de hoje</button>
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

const semAcento = (s: string) => s.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Escolhe o arquivo, diz quem é cada nome da planilha e importa. */
export function ImportarSplitwise({ grupoId, membros }: { grupoId: string; membros: { id: string; nome: string; eu: boolean }[] }) {
  const [estado, agir] = useActionState(importarSplitwise, null);
  const [lido, setLido] = useState<{ csv: string; pessoas: string[]; linhas: number } | null>(null);
  const [quem, setQuem] = useState<string[]>([]);
  const [erro, setErro] = useState("");

  async function abrir(arquivo: File | undefined) {
    setErro("");
    setLido(null);
    if (!arquivo) return;
    try {
      const csv = await arquivo.text();
      const r = lerSplitwise(csv);
      setQuem(
        r.pessoas.map((nome) => {
          const iguais = membros.filter((m) => semAcento(m.nome) === semAcento(nome));
          const parecidos = iguais.length ? iguais : membros.filter((m) => semAcento(m.nome).split(" ")[0] === semAcento(nome).split(" ")[0]);
          return parecidos.length === 1 ? parecidos[0].id : "";
        }),
      );
      setLido({ csv, pessoas: r.pessoas, linhas: r.linhas.length });
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  return (
    <form action={agir} className="space-y-3">
      <input type="hidden" name="grupoId" value={grupoId} />
      <p className="text-[14px] text-fosco">
        No Splitwise, abra o grupo → <strong>Ajustes</strong> → <strong>Exportar como planilha</strong> e escolha o arquivo aqui.
      </p>
      <input type="file" accept=".csv,text/csv" aria-label="Planilha do Splitwise" onChange={(e) => abrir(e.target.files?.[0])} className="block w-full text-[15px] file:mr-3 file:min-h-[44px] file:rounded-folha file:border-0 file:bg-realce-fraco file:px-4 file:font-semibold file:text-realce" />
      {lido && !estado?.resumo && (
        <>
          <input type="hidden" name="csv" value={lido.csv} />
          <p className="text-[15px] font-semibold">Quem é cada um?</p>
          <p className="text-[14px] text-fosco">{lido.linhas === 1 ? "1 lançamento" : `${lido.linhas} lançamentos`} na planilha. Confira para ninguém ficar duplicado.</p>
          {lido.pessoas.map((nome, i) => (
            <label key={i} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 break-words font-medium">{nome}</span>
              <span className="w-[58%] shrink-0"><select name={`quem_${i}`} required value={quem[i] ?? ""} onChange={(e) => setQuem((q) => q.map((x, j) => (j === i ? e.target.value : x)))} className="campo py-2">
                <option value="">Escolha</option>
                {membros.map((m) => <option key={m.id} value={m.id}>{m.eu ? `${m.nome} (você)` : m.nome}</option>)}
                <option value="nova">Pessoa nova</option>
              </select></span>
            </label>
          ))}
        </>
      )}
      {(erro || estado?.erro) && <Aviso tom="erro">{erro || estado?.erro}</Aviso>}
      {estado?.resumo && <Aviso tom="ok">Importado: {estado.resumo}</Aviso>}
      {lido && !estado?.resumo && <BotaoEnviar className="botao w-full" espera="Importando…">Importar do Splitwise</BotaoEnviar>}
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
