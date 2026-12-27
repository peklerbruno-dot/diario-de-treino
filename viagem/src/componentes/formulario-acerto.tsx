"use client";

import { useState } from "react";
import { registrarAcerto } from "@/acoes/acertos";
import { CampoDeCambio } from "./cambio";
import { Formulario, useRepor } from "./formulario";
import { pagamentoAMais } from "@/lib/contas";
import { formatar, lerValor, LISTA_DE_MOEDAS } from "@/lib/dinheiro";
import { comoVeio, type ComValores } from "@/lib/formulario";
import { Avatar } from "./pecas";

type M = { id: string; nome: string; cor: string; foto: string };

export function FormularioDeAcerto({ grupoId, membros, de, para, valor, moedaBase, cambios, saldos, hoje, euId, nota = "" }: {
  grupoId: string;
  membros: M[];
  de: string;
  para: string;
  valor: string;
  moedaBase: string;
  cambios: Record<string, number>;
  /** O saldo de cada um no grupo, na moeda dele: positivo tem a receber. */
  saldos: Record<string, number>;
  hoje: string;
  euId: string;
  nota?: string;
}) {
  const [metodo, setMetodo] = useState("pix");
  const [pagou, setPagou] = useState(de);
  const [recebeu, setRecebeu] = useState(para);
  const quemRecebe = pagou !== recebeu ? membros.find((m) => m.id === recebeu) : undefined;
  const nome = (m: M) => (m.id === euId ? "Você" : m.nome);
  const escolha = (campo: string, padrao: string, rotulo: string, e: ComValores, mudar: (id: string) => void) => (
    <label className="block">
      <span className="rotulo">{rotulo}</span>
      <select key={comoVeio(e, campo, padrao)} name={campo} className="campo" defaultValue={comoVeio(e, campo, padrao)} onChange={(ev) => mudar(ev.target.value)} required>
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
            {[pagou, recebeu].map((mid, i) => {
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
            {escolha("deId", de, "Quem pagou", e, setPagou)}
            {escolha("paraId", para, "Para quem", e, setRecebeu)}
          </div>
          <ValorDoAcerto estado={e} grupoId={grupoId} valorInicial={valor} moedaBase={moedaBase} cambios={cambios}
            quemRecebe={quemRecebe && { nome: quemRecebe.id === euId ? "Você" : quemRecebe.nome.split(" ")[0], saldo: saldos[quemRecebe.id] ?? 0 }} />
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

/** O valor, na moeda em que o dinheiro trocou de mão; o saldo anda na do grupo. */
function ValorDoAcerto({ estado, grupoId, valorInicial, moedaBase, cambios, quemRecebe }: {
  estado: ComValores;
  grupoId: string;
  valorInicial: string;
  moedaBase: string;
  cambios: Record<string, number>;
  quemRecebe?: { nome: string; saldo: number };
}) {
  const [texto, setTexto] = useState(valorInicial);
  const [moeda, setMoeda] = useState(moedaBase);
  const [cambio, setCambio] = useState(1);
  const campoMoeda = useRepor(estado, moeda);
  const aMais = quemRecebe && pagamentoAMais(quemRecebe.saldo, Math.round((lerValor(texto) ?? 0) * cambio));
  return (
    <div className="space-y-3">
      <div>
        <label className="rotulo" htmlFor="valor-acerto">Valor</label>
        <div className="flex items-stretch gap-2">
          <select
            ref={campoMoeda}
            name="moeda"
            aria-label="Moeda"
            className="rounded-folha border border-regua bg-linha px-2 text-[16px] font-semibold"
            value={moeda}
            onChange={(e) => {
              setMoeda(e.target.value);
              setCambio(e.target.value === moedaBase ? 1 : (cambios[e.target.value] ?? 0));
              // O valor sugerido é a dívida na moeda do grupo: em outra, não quer dizer nada.
              if (texto === valorInicial) setTexto(e.target.value === moedaBase ? valorInicial : "");
            }}
          >
            {LISTA_DE_MOEDAS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <input id="valor-acerto" name="valor" inputMode="decimal" required className="campo numero min-w-0 flex-1 text-[26px] font-bold" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="0,00" />
        </div>
      </div>
      {moeda !== moedaBase && (
        <CampoDeCambio key={moeda} pagamento grupoId={grupoId} moeda={moeda} moedaBase={moedaBase} cambios={cambios} valor={lerValor(texto) ?? 0} cambio={cambio} aoMudar={setCambio} />
      )}
      <div role="status">
        {aMais && (
          <p className="rounded-folha bg-realce-fraco p-4 text-[15px]">
            <strong>
              {aMais.aReceber > 0
                ? `${quemRecebe.nome} só tem ${formatar(aMais.aReceber, moedaBase)} a receber do grupo.`
                : `${quemRecebe.nome} não tem nada a receber do grupo agora.`}
            </strong>{" "}
            Com esse pagamento, vai ficar devendo {formatar(aMais.ficaDevendo, moedaBase)}. Se o dinheiro já foi, registre mesmo assim: o app acerta a diferença.
          </p>
        )}
      </div>
    </div>
  );
}
