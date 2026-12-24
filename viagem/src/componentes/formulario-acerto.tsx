"use client";

import { useState } from "react";
import { registrarAcerto } from "@/acoes/acertos";
import { Formulario } from "./formulario";
import { comoVeio } from "@/lib/formulario";
import { Avatar } from "./pecas";

type M = { id: string; nome: string; cor: string; foto: string };

export function FormularioDeAcerto({ grupoId, membros, de, para, valor, moedaBase, hoje, euId, nota = "" }: {
  grupoId: string;
  membros: M[];
  de: string;
  para: string;
  valor: string;
  moedaBase: string;
  hoje: string;
  euId: string;
  nota?: string;
}) {
  const [metodo, setMetodo] = useState("pix");
  const nome = (m: M) => (m.id === euId ? "Você" : m.nome);
  const escolha = (campo: string, padrao: string, rotulo: string, e: Parameters<typeof comoVeio>[0]) => (
    <label className="block">
      <span className="rotulo">{rotulo}</span>
      <select name={campo} className="campo" defaultValue={comoVeio(e, campo, padrao)} required>
        <option value="">Escolha</option>
        {membros.map((m) => <option key={m.id} value={m.id}>{nome(m)}</option>)}
      </select>
    </label>
  );
  return (
    <Formulario acao={registrarAcerto} botao="Registrar pagamento">
      {(e) => (
        <>
          <input type="hidden" name="grupoId" value={grupoId} />
          <input type="hidden" name="metodo" value={metodo} />
          <div className="flex items-center justify-center gap-3 py-1" aria-hidden>
            {[de, para].map((mid, i) => {
              const m = membros.find((x) => x.id === mid);
              return m ? (
                <span key={i} className="flex items-center gap-3">
                  {i === 1 && <span className="text-2xl text-fosco">→</span>}
                  <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={52} />
                </span>
              ) : null;
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {escolha("deId", de, "Quem pagou", e)}
            {escolha("paraId", para, "Para quem", e)}
          </div>
          <label className="block">
            <span className="rotulo">Valor ({moedaBase})</span>
            <input name="valor" inputMode="decimal" required className="campo numero text-[26px] font-bold" defaultValue={comoVeio(e, "valor", valor)} placeholder="0,00" />
          </label>
          <fieldset>
            <legend className="rotulo">Como</legend>
            <div className="flex flex-wrap gap-2">
              {[
                ["pix", "Pix"],
                ["dinheiro", "Dinheiro"],
                ["cartao", "Cartão"],
                ["outro", "Outro"],
              ].map(([v, n]) => (
                <button key={v} type="button" onClick={() => setMetodo(v)} aria-pressed={metodo === v} className={`pilula ${metodo === v ? "pilula-ativa" : ""}`}>
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="rotulo">Data</span>
              <input name="data" type="date" className="campo" defaultValue={comoVeio(e, "data", hoje)} />
            </label>
            <label className="block">
              <span className="rotulo">Nota</span>
              <input name="notas" className="campo" defaultValue={comoVeio(e, "notas", nota)} placeholder="Opcional" />
            </label>
          </div>
        </>
      )}
    </Formulario>
  );
}
