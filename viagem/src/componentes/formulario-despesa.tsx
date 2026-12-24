"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { guardarNaFila } from "./fila";
import { lerFotoDoRecibo, salvarDespesa } from "@/acoes/despesas";
import { adivinharCategoria, CATEGORIAS_DE_DESPESA, dividir, ErroDeDivisao, MODOS, type Modo } from "@/lib/contas";
import { formatar, lerValor, LISTA_DE_MOEDAS, paraCampo } from "@/lib/dinheiro";
import { FREQUENCIAS } from "@/lib/recorrencia";
import { reduzir } from "./imagem";
import { BotaoEnviar } from "./formulario";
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
  temRecibo: boolean;
  pagadores: { membroId: string; valor: number }[];
  partes: { membroId: string; valor: number; peso: number }[];
};

const NOMES_DOS_MODOS: Record<Modo, string> = { igual: "igualmente", exato: "por valores", porcentagem: "por porcentagem", cotas: "por cotas" };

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
  temLeitura,
}: {
  grupoId: string;
  membros: Membro[];
  euId: string;
  moedaBase: string;
  cambios: Record<string, number>;
  hoje: string;
  despesa?: DespesaParaEditar;
  temLeitura: boolean;
}) {
  const [estado, agir] = useActionState(salvarDespesa, null);
  const v = estado?.valores;
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const entradaFoto = useRef<HTMLInputElement>(null);

  const [descricao, setDescricao] = useState(v?.descricao ?? despesa?.descricao ?? "");
  const [categoria, setCategoria] = useState(v?.categoria ?? despesa?.categoria ?? "");
  const [categoriaEscolhida, setCategoriaEscolhida] = useState(Boolean(despesa));
  const [valorTexto, setValorTexto] = useState(v?.valor ?? (despesa ? paraCampo(despesa.valor) : ""));
  const [moeda, setMoeda] = useState(v?.moeda ?? despesa?.moeda ?? moedaBase);
  const [cambioTexto, setCambioTexto] = useState(
    v?.cambio ?? String(despesa && despesa.moeda === moeda ? despesa.cambio : (cambios[moeda] ?? "")).replace(".", ","),
  );
  const [data, setData] = useState(v?.data ?? despesa?.data ?? hoje);
  const [modo, setModo] = useState<Modo>((v?.modo as Modo) ?? (despesa?.modo as Modo) ?? "igual");
  const [pagador, setPagador] = useState(
    v?.pagador ?? (despesa ? (despesa.pagadores.length > 1 ? "varios" : despesa.pagadores[0]?.membroId) : euId),
  );
  const [aberto, setAberto] = useState<"" | "pagador" | "divisao">("");
  const [idCliente, setIdCliente] = useState("");
  const [guardada, setGuardada] = useState(false);
  const [recibo, setRecibo] = useState<{ dataUrl: string } | null>(null);
  const [removerRecibo, setRemoverRecibo] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [avisoRecibo, setAvisoRecibo] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);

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
  const cambio = moeda === moedaBase ? 1 : Number(cambioTexto.replace(",", ".")) || 0;
  const nome = (m: Membro) => (m.id === euId ? "Você" : m.nome.split(" ")[0]);
  const nomeDoPagador = pagador === "varios" ? "várias pessoas" : (membros.find((m) => m.id === pagador)?.id === euId ? "você" : membros.find((m) => m.id === pagador)?.nome.split(" ")[0]);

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

  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    setAvisoRecibo(null);
    try {
      const img = await reduzir(arquivo);
      setRecibo({ dataUrl: img.previa });
      setRemoverRecibo(false);
      if (!temLeitura || despesa) return;
      setLendo(true);
      const r = await lerFotoDoRecibo(grupoId, { tipo: img.tipo, base64: img.base64 });
      if (r.erro || !r.recibo) {
        setAvisoRecibo({ tom: "erro", texto: r.erro ?? "Não consegui ler a foto — o recibo fica anexado mesmo assim." });
        return;
      }
      const lido = r.recibo;
      if (!descricao) setDescricao(lido.descricao);
      setValorTexto(paraCampo(lido.valor));
      setMoeda(lido.moeda);
      setCambioTexto(String(lido.cambio ?? cambios[lido.moeda] ?? "").replace(".", ","));
      setData(lido.data);
      setCategoria(lido.categoria);
      setCategoriaEscolhida(true);
      setAvisoRecibo({ tom: "ok", texto: `Li o recibo: ${lido.descricao}, ${formatar(lido.valor, lido.moeda)}. Confira e diga como divide.` });
    } catch {
      setAvisoRecibo({ tom: "erro", texto: "Não consegui abrir essa foto." });
    } finally {
      setLendo(false);
      if (entradaFoto.current) entradaFoto.current.value = "";
    }
  }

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
      className="space-y-4"
    >
      <input type="hidden" name="grupoId" value={grupoId} />
      {idCliente && <input type="hidden" name="idCliente" value={idCliente} />}
      {despesa && <input type="hidden" name="despesaId" value={despesa.id} />}
      <input type="hidden" name="modo" value={modo} />
      <input type="hidden" name="categoria" value={categoria || "outro"} />
      {recibo && <input type="hidden" name="recibo" value={recibo.dataUrl} />}
      {removerRecibo && <input type="hidden" name="removerRecibo" value="sim" />}

      {/* Valor e descrição, o que importa primeiro */}
      <div className="cartao space-y-3 p-4">
        <div className="flex items-stretch gap-2">
          <label className="sr-only" htmlFor="moeda">Moeda</label>
          <select
            id="moeda"
            name="moeda"
            className="rounded-folha border border-regua bg-linha px-2 text-[16px] font-semibold"
            value={moeda}
            onChange={(e) => {
              setMoeda(e.target.value);
              setCambioTexto(String(cambios[e.target.value] ?? "").replace(".", ","));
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
            className="valor min-w-0 flex-1 rounded-folha border border-regua bg-cartao px-3 py-2 text-[34px] outline-none focus:border-realce"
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
          placeholder="O que foi? (jantar, mercado, Uber…)"
        />
        {moeda !== moedaBase && (
          <label className="block">
            <span className="rotulo">1 {moeda} = quantos {moedaBase}?</span>
            <input name="cambio" inputMode="decimal" className="campo numero" value={cambioTexto} onChange={(e) => setCambioTexto(e.target.value)} placeholder="0,29" />
            {valor > 0 && cambio > 0 && (
              <span className="mt-1 block text-[13px] text-fosco">
                {formatar(valor, moeda)} ≈ {formatar(Math.round(valor * cambio), moedaBase)}. Pagou no cartão? Use o câmbio da fatura.
              </span>
            )}
          </label>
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

      {/* "Pago por você e dividido igualmente" */}
      <div className="cartao overflow-hidden">
        <p className="px-4 pt-4 text-[16px] leading-relaxed">
          Pago por{" "}
          <button type="button" onClick={() => setAberto(aberto === "pagador" ? "" : "pagador")} className="rounded-pilula bg-realce-fraco px-3 py-1 font-semibold text-realce" aria-expanded={aberto === "pagador"}>
            {nomeDoPagador}
          </button>{" "}
          e dividido{" "}
          <button type="button" onClick={() => setAberto(aberto === "divisao" ? "" : "divisao")} className="rounded-pilula bg-realce-fraco px-3 py-1 font-semibold text-realce" aria-expanded={aberto === "divisao"}>
            {NOMES_DOS_MODOS[modo]}
          </button>
        </p>
        <p className="px-4 pb-4 pt-1.5 text-[13px] text-fosco">
          {previa.erro && valor > 0 ? (
            <span className="text-ambar">{previa.erro}</span>
          ) : valor > 0 && quantosNaDivisao > 0 ? (
            modo === "igual" ? `${formatar(Math.round(valor / quantosNaDivisao), moeda)} por pessoa, entre ${quantosNaDivisao}.` : `Entre ${quantosNaDivisao} pessoas.`
          ) : (
            "Toque para mudar quem pagou ou como divide."
          )}
        </p>

        {/* Quem pagou */}
        <div hidden={aberto !== "pagador"} className="border-t border-linha px-4 py-3">
          <input type="hidden" name="pagador" value={pagador} />
          <ul className="space-y-1">
            {membros.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => setPagador(m.id)} className={`flex min-h-[48px] w-full items-center gap-3 rounded-folha px-2 text-left ${pagador === m.id ? "bg-realce-fraco" : ""}`} aria-pressed={pagador === m.id}>
                  <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={32} />
                  <span className="flex-1 font-medium">{nome(m)}</span>
                  {pagador === m.id && <span className="text-realce" aria-hidden>✓</span>}
                </button>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => setPagador("varios")} className={`flex min-h-[48px] w-full items-center gap-3 rounded-folha px-2 text-left ${pagador === "varios" ? "bg-realce-fraco" : ""}`} aria-pressed={pagador === "varios"}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-linha" aria-hidden>👥</span>
                <span className="flex-1 font-medium">Mais de uma pessoa</span>
              </button>
            </li>
          </ul>
          {pagador === "varios" && (
            <div className="mt-2 space-y-2 border-t border-linha pt-3">
              {membros.map((m) => (
                <label key={m.id} className="flex items-center gap-3">
                  <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={28} />
                  <span className="flex-1">{nome(m)} pagou</span>
                  <input name={`pago_${m.id}`} inputMode="decimal" className="campo numero w-32 py-2 text-right" value={pagos[m.id] ?? ""} onChange={(e) => setPagos((x) => ({ ...x, [m.id]: e.target.value }))} placeholder="0,00" />
                </label>
              ))}
              <p className={`text-right text-[14px] font-medium ${somaPagos === valor ? "text-verde" : "text-ambar"}`}>
                {somaPagos === valor ? "Fecha ✓" : `Soma ${formatar(somaPagos, moeda)} de ${formatar(valor, moeda)}`}
              </p>
            </div>
          )}
        </div>

        {/* Como dividir */}
        <div hidden={aberto !== "divisao"} className="border-t border-linha px-4 py-3">
          <div className="grid grid-cols-4 gap-1 rounded-folha bg-linha p-1">
            {MODOS.map((m) => (
              <button
                key={m.valor}
                type="button"
                onClick={() => trocarModo(m.valor)}
                aria-pressed={modo === m.valor}
                className={`min-h-[40px] rounded-[10px] text-[15px] font-semibold ${modo === m.valor ? "bg-cartao text-realce shadow-cartao" : "text-grafite"}`}
              >
                {m.nome}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-fosco">{MODOS.find((m) => m.valor === modo)?.dica}</p>
          <ul className="mt-1 divide-y divide-linha">
            {membros.map((m) => {
              const parte = previa.partes.get(m.id);
              return (
                <li key={m.id} className="flex min-h-[52px] items-center gap-3 py-1.5">
                  {modo === "igual" && (
                    <input
                      type="checkbox"
                      checked={incluidos[m.id] ?? false}
                      onChange={(e) => setIncluidos((x) => ({ ...x, [m.id]: e.target.checked }))}
                      className="h-5 w-5 accent-[var(--realce)]"
                      aria-label={`Incluir ${nome(m)}`}
                    />
                  )}
                  <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={28} />
                  <span className="flex-1">{nome(m)}</span>
                  {modo !== "igual" && (
                    <span className="flex items-center gap-1">
                      <input
                        inputMode="decimal"
                        className="campo numero w-24 py-2 text-right"
                        value={numeros[m.id] ?? ""}
                        onChange={(e) => setNumeros((x) => ({ ...x, [m.id]: e.target.value }))}
                        placeholder="0"
                        aria-label={`${modo === "exato" ? "Valor" : modo === "porcentagem" ? "Porcentagem" : "Cotas"} de ${nome(m)}`}
                      />
                      <span className="w-5 text-[14px] text-fosco">{modo === "porcentagem" ? "%" : modo === "cotas" ? "×" : ""}</span>
                    </span>
                  )}
                  <span className="numero w-24 text-right text-[14px] text-grafite">{parte != null ? formatar(parte, moeda) : "—"}</span>
                </li>
              );
            })}
          </ul>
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
            <strong>É um gasto ou um pagamento?</strong>{" "}
            {pagouPara
              ? `Se ${pagador === euId ? "você só está" : `${nomeDoPagador} só está`} pagando o que deve a ${pagouPara.id === euId ? "você" : nome(pagouPara)}, lance como pagamento.`
              : "Se alguém só está pagando o que deve a outra pessoa, lance como pagamento."}
          </p>
          <Link href={linkPagamento} className="mt-1 inline-flex min-h-[44px] items-center font-semibold text-realce underline underline-offset-4">Lançar como pagamento</Link>
        </div>
      )}

      {/* Data, recibo, repetir, notas */}
      <div className="cartao divide-y divide-linha">
        <label className="flex min-h-[56px] items-center justify-between gap-3 px-4">
          <span className="font-medium">📅 Data</span>
          <input name="data" type="date" value={data} onChange={(e) => setData(e.target.value)} className="bg-transparent text-right text-grafite outline-none" />
        </label>
        <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2">
          <span className="font-medium">📷 Recibo</span>
          <span className="flex items-center gap-2">
            {(recibo || (despesa?.temRecibo && !removerRecibo)) && (
              <>
                {recibo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={recibo.dataUrl} alt="Recibo" className="h-10 w-10 rounded-lg object-cover" />
                )}
                <button type="button" onClick={() => { setRecibo(null); setRemoverRecibo(Boolean(despesa?.temRecibo)); }} className="min-h-[44px] px-2 text-[14px] text-fosco">
                  Tirar
                </button>
              </>
            )}
            <button type="button" onClick={() => entradaFoto.current?.click()} disabled={lendo} className="botao-suave">
              {lendo ? "Lendo…" : recibo || despesa?.temRecibo ? "Trocar" : temLeitura && !despesa ? "Foto (eu leio)" : "Foto"}
            </button>
          </span>
          <input ref={entradaFoto} type="file" accept="image/*" hidden onChange={(e) => escolherFoto(e.target.files?.[0])} />
        </div>
        {!despesa && (
          <label className="flex min-h-[56px] items-center justify-between gap-3 px-4">
            <span className="font-medium">🔁 Repetir</span>
            <select name="repetir" defaultValue={v?.repetir ?? ""} className="bg-transparent text-right text-grafite outline-none">
              <option value="">Não</option>
              {FREQUENCIAS.map((f) => <option key={f.valor} value={f.valor}>{f.nome}</option>)}
            </select>
          </label>
        )}
        <label className="block px-4 py-3">
          <span className="sr-only">Notas</span>
          <textarea name="notas" rows={2} defaultValue={v?.notas ?? despesa?.notas} placeholder="📝 Notas (opcional)" className="w-full resize-none bg-transparent outline-none placeholder:text-fosco" />
        </label>
      </div>

      {avisoRecibo && <Aviso tom={avisoRecibo.tom}>{avisoRecibo.texto}</Aviso>}
      {estado?.erro && <Aviso tom="erro">{estado.erro}</Aviso>}
      {guardada && <Aviso tom="atencao">📶 Sem internet: guardei no celular. Ela sobe sozinha quando o sinal voltar.</Aviso>}
      <BotaoEnviar className="botao w-full text-[17px]">{despesa ? "Salvar" : "Lançar despesa"}</BotaoEnviar>
    </form>
  );
}
