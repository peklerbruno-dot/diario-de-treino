"use client";

import { useActionState, useState } from "react";
import { sortearAmigoOculto, verQuemTirei } from "@/acoes/amigo-oculto";
import { MINIMO_NO_SORTEIO } from "@/lib/sorteio";
import { EscolherPessoas } from "./escolher-pessoas";
import { BotaoEnviar } from "./formulario";
import { Aviso, Avatar } from "./pecas";

export function FormularioDeSorteio({ grupoId, euId, pessoas, inicio, limite = "", data = "", refazer = "" }: {
  grupoId: string;
  euId: string;
  pessoas: { id: string; nome: string; cor: string; foto: string; semConta: boolean }[];
  /** Quem já vem marcado. */
  inicio: string[];
  limite?: string;
  data?: string;
  /** O sorteio que este vai trocar. */
  refazer?: string;
}) {
  const [estado, agir] = useActionState(sortearAmigoOculto, null);
  const [dentro, setDentro] = useState<Record<string, boolean>>(() => Object.fromEntries(inicio.map((id) => [id, true])));
  const marcados = pessoas.filter((p) => dentro[p.id]);
  const semConta = marcados.filter((p) => p.semConta).map((p) => p.nome.split(" ")[0]);
  const v = estado?.valores;
  return (
    <form action={agir} className="space-y-3">
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="refazer" value={refazer} />
      {marcados.map((p) => <input key={p.id} type="hidden" name="quem" value={p.id} />)}
      <div className="cartao px-4 py-3">
        <p className="mb-1 font-semibold">Quem participa <span className="font-normal text-grafite">· {marcados.length}</span></p>
        <EscolherPessoas pessoas={pessoas} euId={euId} dentro={dentro} alternar={(id) => setDentro((x) => ({ ...x, [id]: !x[id] }))} />
        {semConta.length > 0 && (
          <p className="mt-2 text-[14px] text-ambar">Sem conta ainda: {semConta.join(", ")}. Para ver quem tirou, precisa entrar pelo convite do grupo.</p>
        )}
      </div>
      <div className="cartao grid grid-cols-2 gap-3 px-4 py-3">
        <label className="block min-w-0">
          <span className="rotulo">Valor máximo</span>
          <input name="limite" maxLength={60} className="campo" defaultValue={v?.limite ?? limite} placeholder="Opcional" />
        </label>
        <label className="block min-w-0">
          <span className="rotulo">Dia da troca</span>
          <input name="data" type="date" className="campo" defaultValue={v?.data ?? data} />
        </label>
      </div>
      {estado?.erro && <Aviso tom="erro">{estado.erro}</Aviso>}
      <BotaoEnviar className="botao w-full text-[17px]" espera="Sorteando…">{marcados.length < MINIMO_NO_SORTEIO ? `Marque pelo menos ${MINIMO_NO_SORTEIO}` : refazer ? "Sortear de novo" : "Sortear"}</BotaoEnviar>
    </form>
  );
}

/** O nome só sai do servidor quando a pessoa toca, e some da tela com outro toque. */
export function QuemEuTirei({ grupoId }: { grupoId: string }) {
  const [r, setR] = useState<Awaited<ReturnType<typeof verQuemTirei>> | null>(null);
  const [abrindo, setAbrindo] = useState(false);
  async function abrir() {
    setAbrindo(true);
    setR(await verQuemTirei(grupoId).catch(() => ({ erro: "Sem conexão. Tente de novo." })));
    setAbrindo(false);
  }
  return (
    <div aria-live="polite">
      {r?.nome ? (
        <div className="flex flex-col items-center gap-3 py-2">
          <p className="text-[15px] text-grafite">Você tirou</p>
          <Avatar nome={r.nome} cor={r.cor ?? ""} foto={r.foto} tamanho={88} />
          <p className="titulo text-center text-[32px] leading-tight">{r.nome}</p>
          <button type="button" onClick={() => setR(null)} className="botao-leve w-full">Esconder</button>
        </div>
      ) : (
        <>
          <p className="mb-3 text-center text-[15px] text-grafite">Ninguém olhando a sua tela?</p>
          <button type="button" disabled={abrindo} onClick={abrir} className="botao w-full text-[17px]">{abrindo ? "Abrindo…" : "Ver quem eu tirei"}</button>
          {r?.erro && <div className="mt-3"><Aviso tom="erro">{r.erro}</Aviso></div>}
        </>
      )}
    </div>
  );
}
