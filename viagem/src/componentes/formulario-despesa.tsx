"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { guardarNaFila } from "./fila";
import { salvarDespesa } from "@/acoes/despesas";
import { adivinharCategoria, CATEGORIAS_DE_DESPESA, dividir, ErroDeDivisao, MODOS, type Modo } from "@/lib/contas";
import { formatar, lerValor, LISTA_DE_MOEDAS, paraCampo } from "@/lib/dinheiro";
import { useDiaDoCelular } from "./dia";
import { CampoDeCambio } from "./cambio";
import { BotaoEnviar, useRepor } from "./formulario";
import { Aviso, Avatar } from "./pecas";

type Membro = { id: string; nome: string; cor: string; foto: string };
export type DespesaParaEditar = {
  id: string;
  descricao: string;
  categoria: string;
  data: string;
  valor: number;
  moeda: string;
  cambio: number;
  modo: string;
  notas: string;
  pagadores: { membroId: string; valor: number }[];
  partes: { membroId: string; valor: number; peso: number }[];
};

/**
 * A despesa, com a divisão ao vivo: enquanto se digita, cada pessoa mostra
 * quanto lhe cabe. A prévia usa a mesma `dividir` que o servidor usa para
 * gravar, então o que aparece é o que fica.
 */
export function FormularioDeDespesa({
  grupoId,
  membros,
  euId,
  moedaBase,
  cambios,
  hoje,
  despesa,
}: {
  grupoId: string;
  membros: Membro[];
  euId: string;
  moedaBase: string;
  cambios: Record<string, number>;
  hoje: string;
  despesa?: DespesaParaEditar;
}) {
  const [estado, agir] = useActionState(salvarDespesa, null);
  const v = estado?.valores;
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);

  const [descricao, setDescricao] = useState(v?.descricao ?? despesa?.descricao ?? "");
  const [categoria, setCategoria] = useState(v?.categoria ?? despesa?.categoria ?? "");
  const [categoriaEscolhida, setCategoriaEscolhida] = useState(Boolean(despesa));
  const [valorTexto, setValorTexto] = useState(v?.valor ?? (despesa ? paraCampo(despesa.valor) : ""));
  const [moeda, setMoeda] = useState(v?.moeda ?? despesa?.moeda ?? moedaBase);
  const [cambioDaMoeda, setCambioDaMoeda] = useState(despesa && despesa.moeda === moeda ? despesa.cambio : (cambios[moeda] ?? 0));
  const campoMoeda = useRepor(estado, moeda);
  const [data, setData] = useState(v?.data ?? despesa?.data ?? hoje);
  useDiaDoCelular(!despesa, setData);
  const [modo, setModo] = useState<Modo>((v?.modo as Modo) ?? (despesa?.modo as Modo) ?? "igual");
  const [pagador, setPagador] = useState(
    v?.pagador ?? (despesa ? (despesa.pagadores.length > 1 ? "varios" : despesa.pagadores[0]?.membroId) : euId),
  );
  const campoPagador = useRepor(estado, pagador ?? "");
  const [diferente, setDiferente] = useState(modo !== "igual");
  const [idCliente, setIdCliente] = useState("");
  const [guardada, setGuardada] = useState(false);

  useEffect(() => {
    if (!despesa) setIdCliente(crypto.randomUUID());
  }, [despesa]);

  // A categoria segue a descrição até a pessoa escolher uma à mão.
  useEffect(() => {
    if (categoriaEscolhida) return;
    setCategoria(adivinharCategoria(descricao) ?? "");
  }, [descricao, categoriaEscolhida]);

  // A categoria escolhida (ou adivinhada) rola para a vista na faixa de categorias.
  const faixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = faixa.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (el && faixa.current) faixa.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
  }, [categoria]);

  const parteDe = (mid: string) => despesa?.partes.find((p) => p.membroId === mid);
  const [incluidos, setIncluidos] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(membros.map((m) => [m.id, despesa ? Boolean(parteDe(m.id)) : true])),
  );
  const [numeros, setNumeros] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      membros.map((m) => {
        const p = parteDe(m.id);
        if (!p || !despesa) return [m.id, ""];
        if (despesa.modo === "exato") return [m.id, paraCampo(p.valor)];
        return [m.id, String(p.peso).replace(".", ",")];
      }),
    ),
  );
  const [pagos, setPagos] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      membros.map((m) => {
        const p = despesa?.pagadores.find((x) => x.membroId === m.id);
        return [m.id, p ? paraCampo(p.valor) : ""];
      }),
    ),
  );

  const valor = lerValor(valorTexto) ?? 0;
  const cambio = moeda === moedaBase ? 1 : cambioDaMoeda;
  const nome = (m: Membro) => (m.id === euId ? "Você" : m.nome.split(" ")[0]);
  const nomeDoPagador = membros.find((m) => m.id === pagador)?.nome.split(" ")[0];

  const todosDentro = membros.every((m) => incluidos[m.id]);

  function trocarModo(novo: Modo) {
    setModo(novo);
    const ativos = membros.filter((m) => incluidos[m.id] !== false);
    const n = ativos.length || 1;
    setNumeros(
      Object.fromEntries(
        membros.map((m) => {
          const ativo = incluidos[m.id] !== false;
          if (novo === "porcentagem") return [m.id, ativo ? (Math.round((100 / n) * 100) / 100).toString().replace(".", ",") : ""];
          if (novo === "cotas") return [m.id, ativo ? "1" : ""];
          return [m.id, ""];
        }),
      ),
    );
  }

  const previa = useMemo(() => {
    if (valor <= 0) return { partes: new Map<string, number>(), erro: "" };
    const entradas = membros
      .map((m) => {
        if (modo === "igual") return incluidos[m.id] ? { membroId: m.id, valor: 1 } : null;
        const t = numeros[m.id] ?? "";
        const n = modo === "exato" ? (lerValor(t) ?? 0) : Number(t.replace(",", ".")) || 0;
        return n > 0 ? { membroId: m.id, valor: n } : null;
      })
      .filter((x): x is { membroId: string; valor: number } => x !== null);
    try {
      const partes = dividir(modo, valor, entradas);
      return { partes: new Map(partes.map((p) => [p.membroId, p.valor])), erro: "" };
    } catch (e) {
      return { partes: new Map<string, number>(), erro: e instanceof ErroDeDivisao ? e.message : "" };
    }
  }, [valor, modo, incluidos, numeros, membros]);

  const somaPagos = membros.reduce((a, m) => a + (lerValor(pagos[m.id] ?? "") ?? 0), 0);
  const quantosNaDivisao = [...previa.partes.keys()].length;

  // Alguém pagando o que devia não é gasto: oferece o caminho certo antes de lançar.
  const soUm = quantosNaDivisao === 1 ? [...previa.partes.keys()][0] : null;
  const pagouPara = !despesa && pagador !== "varios" && soUm && soUm !== pagador ? membros.find((m) => m.id === soUm) : undefined;
  const nomeDePagamento = !despesa && /^(pago|paguei|pagou|pagamento|pix|acerto|quitei|quitou|devolu)/i.test(descricao.trim());
  const linkPagamento = pagouPara
    ? `/g/${grupoId}/acertar?${new URLSearchParams({ novo: "1", de: pagador, para: pagouPara.id, ...(cambio > 0 ? { valor: String(Math.round(valor * cambio)) } : {}), data, nota: descricao })}`
    : `/g/${grupoId}/acertar?novo=1`;

  return (
    <form
      ref={formulario}
      action={agir}
      onSubmit={(e) => {
        // Sem internet: guarda no celular e a fila envia quando o sinal voltar.
        if (despesa || navigator.onLine) return;
        e.preventDefault();
        const campos: Record<string, string> = {};
        new FormData(e.currentTarget).forEach((valor, nome) => {
          if (typeof valor === "string") campos[nome] = valor;
        });
        if (guardarNaFila(grupoId, campos)) {
          setGuardada(true);
          setTimeout(() => router.push(`/g/${grupoId}`), 1200);
        }
      }}
      className="space-y-3"
    >
      <input type="hidden" name="grupoId" value={grupoId} />
      {idCliente && <input type="hidden" name="idCliente" value={idCliente} />}
      {despesa && <input type="hidden" name="despesaId" value={despesa.id} />}
      <input type="hidden" name="modo" value={modo} />
      <input type="hidden" name="categoria" value={categoria || "outro"} />
      {!despesa && <input type="hidden" name="data" value={data} />}

      {/* Valor e descrição, o que importa primeiro */}
      <div className="cartao space-y-2 p-3">
        <div className="flex items-stretch gap-2">
          <label className="sr-only" htmlFor="moeda">Moeda</label>
          <select
            ref={campoMoeda}
            id="moeda"
            name="moeda"
            className="rounded-folha border border-regua bg-linha px-2 text-[16px] font-semibold"
            value={moeda}
            onChange={(e) => {
              setMoeda(e.target.value);
              setCambioDaMoeda(cambios[e.target.value] ?? 0);
            }}
          >
            {LISTA_DE_MOEDAS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <label className="sr-only" htmlFor="valor">Valor</label>
          <input
            id="valor"
            name="valor"
            inputMode="decimal"
            required
            autoFocus={!despesa}
            className="valor min-w-0 flex-1 rounded-folha border border-regua bg-cartao px-3 py-1 text-[32px] outline-none focus:border-realce"
            value={valorTexto}
            onChange={(e) => setValorTexto(e.target.value)}
            placeholder="0,00"
          />
        </div>
        <label className="sr-only" htmlFor="descricao">Descrição</label>
        <input
          id="descricao"
          name="descricao"
          required
          maxLength={140}
          className="campo text-[17px]"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="O que foi?"
        />
        {moeda !== moedaBase && (
          <CampoDeCambio key={moeda} grupoId={grupoId} moeda={moeda} moedaBase={moedaBase} cambios={cambios} valor={valor} cambio={cambio} aoMudar={setCambioDaMoeda} />
        )}
      </div>

      {/* Categoria */}
      <div ref={faixa} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label="Categoria">
        {CATEGORIAS_DE_DESPESA.map((c) => (
          <button
            key={c.valor}
            type="button"
            role="radio"
            aria-checked={categoria === c.valor}
            onClick={() => {
              setCategoria(c.valor);
              setCategoriaEscolhida(true);
            }}
            className={`pilula shrink-0 ${categoria === c.valor ? "pilula-ativa" : ""}`}
          >
            <span aria-hidden>{c.emoji}</span> {c.nome}
          </button>
        ))}
      </div>

      {/* Quem pagou e entre quem */}
      <div className="cartao px-4 pt-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="pagador" className="font-semibold">Quem pagou</label>
          <select
            ref={campoPagador}
            id="pagador"
            name="pagador"
            value={pagador}
            onChange={(e) => setPagador(e.target.value)}
            className="min-h-[44px] max-w-[60%] rounded-pilula bg-realce-fraco px-4 font-semibold text-realce"
          >
            {membros.map((m) => <option key={m.id} value={m.id}>{nome(m)}</option>)}
            <option value="varios">Mais de uma pessoa</option>
          </select>
        </div>
        {pagador === "varios" && (
          <div className="mt-3 space-y-2">
            {membros.map((m) => (
              <label key={m.id} className="flex items-center gap-3">
                <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={28} />
                <span className="flex-1">{nome(m)}</span>
                <input name={`pago_${m.id}`} inputMode="decimal" className="campo numero !w-32 shrink-0 py-2 text-right" value={pagos[m.id] ?? ""} onChange={(e) => setPagos((x) => ({ ...x, [m.id]: e.target.value }))} placeholder="0,00" aria-label={`Quanto ${nome(m)} pagou`} />
              </label>
            ))}
            <p className={`text-right text-[14px] font-medium ${somaPagos === valor ? "text-verde" : "text-ambar"}`}>
              {somaPagos === valor ? "Fecha ✓" : `Soma ${formatar(somaPagos, moeda)} de ${formatar(valor, moeda)}`}
            </p>
          </div>
        )}

        <div className="mt-2 flex min-h-[44px] items-center justify-between gap-3 border-t border-linha pt-1">
          <span>
            <span className="font-semibold">Entre quem</span>
            {modo === "igual" && valor > 0 && quantosNaDivisao > 0 && (
              <span className="text-[14px] text-grafite" role="status"> · <strong className="numero">{formatar(Math.round(valor / quantosNaDivisao), moeda)}</strong> cada</span>
            )}
          </span>
          {modo === "igual" && (
            <button type="button" onClick={() => setIncluidos(Object.fromEntries(membros.map((m) => [m.id, !todosDentro])))} className="min-h-[44px] px-2 text-[15px] font-semibold text-realce">
              {todosDentro ? "Limpar" : "Todos"}
            </button>
          )}
        </div>

        {diferente && (
          <div className="mb-2 grid grid-cols-4 gap-1 rounded-folha bg-linha p-1">
            {MODOS.map((m) => (
              <button
                key={m.valor}
                type="button"
                onClick={() => trocarModo(m.valor)}
                aria-pressed={modo === m.valor}
                aria-label={m.dica}
                className={`min-h-[44px] rounded-[10px] text-[15px] font-semibold ${modo === m.valor ? "bg-cartao text-realce shadow-cartao" : "text-grafite"}`}
              >
                {m.nome}
              </button>
            ))}
          </div>
        )}

        {modo === "igual" ? (
          <ul className="grid grid-cols-5 gap-y-1">
            {membros.map((m) => {
              const dentro = incluidos[m.id] ?? false;
              return (
                <li key={m.id}>
                  <button type="button" aria-pressed={dentro} onClick={() => setIncluidos((x) => ({ ...x, [m.id]: !dentro }))} className="flex w-full flex-col items-center gap-1 py-1.5">
                    <span className={`relative rounded-full ${dentro ? "" : "opacity-30 grayscale"}`}>
                      <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={42} />
                      {dentro && <span aria-hidden className="absolute -bottom-0.5 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-realce text-[11px] font-bold text-realce-tinta ring-2 ring-cartao">✓</span>}
                    </span>
                    <span className={`w-full truncate text-center text-[13px] ${dentro ? "font-semibold" : "text-fosco"}`}>{nome(m)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="divide-y divide-linha">
            {membros.map((m) => {
              const parte = previa.partes.get(m.id);
              return (
                <li key={m.id} className="flex min-h-[52px] items-center gap-3 py-1.5">
                  <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={28} />
                  <span className="min-w-0 flex-1 truncate">{nome(m)}</span>
                  <input
                    inputMode="decimal"
                    className="campo numero !w-28 shrink-0 py-2 text-right"
                    value={numeros[m.id] ?? ""}
                    onChange={(e) => setNumeros((x) => ({ ...x, [m.id]: e.target.value }))}
                    placeholder="0"
                    aria-label={`${modo === "exato" ? "Valor" : modo === "porcentagem" ? "Porcentagem" : "Cotas"} de ${nome(m)}`}
                  />
                  {modo !== "exato" && <span className="numero w-24 text-right text-[14px] text-grafite">{parte != null ? formatar(parte, moeda) : "—"}</span>}
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-1 flex min-h-[44px] items-center justify-between gap-3 text-[15px]">
          <span role="status">
            {previa.erro && valor > 0 && <span className="text-ambar">{previa.erro}</span>}
          </span>
          {!diferente && (
            <button type="button" onClick={() => setDiferente(true)} className="min-h-[44px] shrink-0 px-2 font-semibold text-realce">Dividir diferente</button>
          )}
        </div>
        {/* Os campos da divisão vão sempre, mesmo com a seção fechada. */}
        {membros.map((m) =>
          modo === "igual" ? (
            incluidos[m.id] ? <input key={m.id} type="hidden" name={`inc_${m.id}`} value="sim" /> : null
          ) : (
            <input key={m.id} type="hidden" name={`${modo === "exato" ? "val" : modo === "porcentagem" ? "pct" : "cota"}_${m.id}`} value={numeros[m.id] ?? ""} />
          ),
        )}
      </div>

      {(pagouPara || nomeDePagamento) && (
        <div className="rounded-folha bg-realce-fraco p-4 text-[15px]" role="status">
          <p>
            <strong>{pagouPara ? `${pagador === euId ? "Você" : nomeDoPagador} está pagando o que deve a ${pagouPara.id === euId ? "você" : nome(pagouPara)}?` : "É alguém pagando uma dívida?"}</strong>
          </p>
          <Link href={linkPagamento} className="mt-1 inline-flex min-h-[44px] items-center font-semibold text-realce underline underline-offset-4">Lançar como pagamento</Link>
        </div>
      )}

      {despesa && (
        <div className="cartao divide-y divide-linha">
          <label className="flex min-h-[52px] items-center justify-between gap-3 px-4">
            <span className="font-semibold">Data</span>
            <input name="data" type="date" value={data} onChange={(e) => setData(e.target.value)} className="bg-transparent text-right text-grafite outline-none" />
          </label>
          {despesa.notas ? (
            <label className="block px-4 py-3">
              <span className="sr-only">Notas</span>
              <textarea name="notas" rows={2} defaultValue={v?.notas ?? despesa.notas} className="w-full resize-none bg-transparent outline-none" />
            </label>
          ) : null}
        </div>
      )}

      {estado?.erro && <Aviso tom="erro">{estado.erro}</Aviso>}
      {guardada && <Aviso tom="atencao">📶 Sem internet: guardei no celular. Ela sobe sozinha quando o sinal voltar.</Aviso>}
      <div className="no-pe sticky z-20">
        <BotaoEnviar className="botao w-full text-[17px] shadow-flutua">{despesa ? "Salvar" : "Lançar"}</BotaoEnviar>
      </div>
    </form>
  );
}
