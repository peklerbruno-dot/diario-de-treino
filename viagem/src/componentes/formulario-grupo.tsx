"use client";

import { useState } from "react";
import { criarGrupo, editarGrupo } from "@/acoes/grupos";
import { Formulario } from "./formulario";
import { Aviso } from "./pecas";
import { comoVeio } from "@/lib/formulario";
import { LISTA_DE_MOEDAS, MOEDAS } from "@/lib/dinheiro";
import { TIPOS_DE_GRUPO } from "@/lib/cores";

type Grupo = { id: string; nome: string; tipo: string; inicio: string | null; fim: string | null; moedaBase: string; simplificar: boolean };

export function FormularioDeGrupo({ grupo }: { grupo?: Grupo }) {
  const [tipo, setTipo] = useState(grupo?.tipo ?? "viagem");
  return (
    <Formulario acao={grupo ? editarGrupo : criarGrupo} botao={grupo ? "Salvar" : "Criar grupo"}>
      {(e) => (
        <>
          {e?.valores?.ok && <Aviso tom="ok">Salvo.</Aviso>}
          {grupo && <input type="hidden" name="grupoId" value={grupo.id} />}
          <label className="block">
            <span className="rotulo">Nome do grupo</span>
            <input name="nome" required maxLength={60} className="campo" defaultValue={comoVeio(e, "nome", grupo?.nome)} placeholder="México 2026, Apê da Augusta…" />
          </label>

          {grupo?.tipo !== "dupla" && (
            <fieldset>
              <legend className="rotulo">Tipo</legend>
              <input type="hidden" name="tipo" value={tipo} />
              <div className="grid grid-cols-4 gap-2">
                {TIPOS_DE_GRUPO.map((t) => (
                  <button
                    key={t.valor}
                    type="button"
                    onClick={() => setTipo(t.valor)}
                    aria-pressed={tipo === t.valor}
                    className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-folha border text-[13px] font-semibold ${tipo === t.valor ? "border-realce bg-realce-fraco text-realce" : "border-regua bg-cartao text-grafite"}`}
                  >
                    <span className="text-[24px]" aria-hidden>{t.emoji}</span>
                    {t.nome}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {tipo === "viagem" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="rotulo">Ida (opcional)</span>
                <input name="inicio" type="date" className="campo" defaultValue={comoVeio(e, "inicio", grupo?.inicio)} />
              </label>
              <label className="block">
                <span className="rotulo">Volta (opcional)</span>
                <input name="fim" type="date" className="campo" defaultValue={comoVeio(e, "fim", grupo?.fim)} />
              </label>
            </div>
          )}

          <label className="block">
            <span className="rotulo">Moeda das contas</span>
            <select key={comoVeio(e, "moedaBase", grupo?.moedaBase ?? "BRL")} name="moedaBase" className="campo" defaultValue={comoVeio(e, "moedaBase", grupo?.moedaBase ?? "BRL")}>
              {LISTA_DE_MOEDAS.map((m) => (
                <option key={m} value={m}>{MOEDAS[m].nome} ({m})</option>
              ))}
            </select>
            <span className="mt-1 block text-[13px] text-fosco">Os saldos aparecem nela. Dá para lançar em outras moedas, com câmbio.</span>
          </label>

          {grupo ? (
            <label className="flex items-start gap-3 rounded-folha border border-regua p-3.5">
              <input type="checkbox" name="simplificar" value="sim" defaultChecked={grupo.simplificar} className="mt-0.5 h-5 w-5 accent-[var(--realce)]" />
              <span>
                <span className="block font-semibold">Simplificar dívidas</span>
                <span className="block text-[14px] text-fosco">Mostra o menor número de Pix que zera todo mundo. Se a Ana deve ao Bruno e o Bruno deve ao Caio, a Ana paga direto ao Caio.</span>
              </span>
            </label>
          ) : (
            <label className="block">
              <span className="rotulo">Quem mais está no grupo (opcional)</span>
              <textarea name="outros" rows={3} className="campo" defaultValue={comoVeio(e, "outros")} placeholder={"Um nome por linha, ou separados por vírgula"} />
              <span className="mt-1 block text-[13px] text-fosco">Já entram nas contas. Quando abrirem o convite, escolhem o próprio nome.</span>
            </label>
          )}
        </>
      )}
    </Formulario>
  );
}
