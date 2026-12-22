"use client";

import { useState } from "react";
import { FolhaDeLancamento } from "@/componentes/folha-de-lancamento";
import { Cartao, Dinheiro, Selo, Titulo, Voltar } from "@/componentes/pecas";
import { useEstado } from "@/componentes/usar-loja";
import { buscarLancamentos } from "@/lib/busca";
import { nomeDaCategoria } from "@/lib/categorias";
import { curta, hoje } from "@/lib/datas";
import { categoriasDe, lancamentosVivos } from "@/lib/loja";
import { NOME_DO_TIPO, type Lancamento } from "@/lib/tipos";

/**
 * "Quando foi a última vez que paguei o seguro?"
 *
 * Um campo, uma lista. Tudo está no aparelho, então a resposta aparece a cada
 * letra, sem servidor. Tocar numa linha abre o lançamento para editar — a
 * busca é também o jeito de achar aquele valor errado de três meses atrás.
 */
export function TelaDeBusca() {
  const estado = useEstado();
  const categorias = categoriasDe(estado);
  const [termo, setTermo] = useState("");
  const [editando, setEditando] = useState<Lancamento | null>(null);

  const vivos = lancamentosVivos(estado);
  const achados = buscarLancamentos(vivos, categorias, termo);
  const buscando = termo.trim().length >= 2;
  // Antes de digitar, a tela não fica em branco: os últimos lançamentos, que
  // é quase sempre o que se veio corrigir.
  const agora = hoje();
  const ultimos = buscando
    ? []
    : vivos
        .filter((l) => !l.previsto && l.data <= agora)
        .sort(
          (a, b) =>
            b.data.localeCompare(a.data) ||
            (b.criadoEm ?? "").localeCompare(a.criadoEm ?? ""),
        )
        .slice(0, 10);
  const lista = buscando ? achados : ultimos;

  return (
    <div>
      <Voltar para="/mais" nome="Mais" />
      <Titulo>Buscar</Titulo>

      <input
        type="search"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="seguro, ifood, mercado…"
        autoFocus
        enterKeyHint="search"
        aria-label="O que procurar"
        className="mt-4 w-full rounded-folha border border-regua bg-cartao px-4 py-3 text-[1.0625rem] outline-none focus:border-saldo"
      />

      {termo.trim().length >= 2 && achados.length === 0 && (
        <p className="mt-4 text-[0.9375rem] text-grafite">
          Nada com “{termo.trim()}” na nota nem na categoria.
        </p>
      )}

      {!buscando && ultimos.length > 0 && (
        <h2 className="mt-5 text-[0.9375rem] font-semibold text-grafite">
          Últimos lançamentos
        </h2>
      )}

      {lista.length > 0 && (
        <Cartao className={`${buscando ? "mt-4" : "mt-2"} px-4 py-1`}>
          {lista.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setEditando(l)}
              className="flex w-full items-baseline justify-between gap-3 border-b border-linha py-2.5 text-left last:border-b-0"
            >
              <span className="min-w-0">
                <span className="block truncate text-[0.9375rem]">
                  {l.nota ||
                    (l.categoria && nomeDaCategoria(categorias, l.categoria)) ||
                    nomeDoTipo(l)}
                  {l.previsto && <Selo tom="quieto">previsto</Selo>}
                </span>
                <span className="tabular mt-0.5 block text-[0.7812rem] text-fosco">
                  {curta(l.data)}/{l.data.slice(0, 4)} · {nomeDoTipo(l)}
                  {l.categoria
                    ? ` · ${nomeDaCategoria(categorias, l.categoria)}`
                    : ""}
                </span>
              </span>
              <Dinheiro cents={l.valorCents} papel={corDe(l)} />
            </button>
          ))}
          {buscando && achados.length >= 80 && (
            <p className="py-2.5 text-[0.7812rem] text-fosco">
              Mostrando os 80 mais recentes — refine a busca.
            </p>
          )}
        </Cartao>
      )}

      {editando && (
        <FolhaDeLancamento
          data={editando.data}
          lancamento={editando}
          aoFechar={() => setEditando(null)}
        />
      )}
    </div>
  );
}

const corDe = (l: Lancamento) =>
  l.tipo === "ENTRADA"
    ? "entrada"
    : l.tipo === "SAIDA"
      ? "saida"
      : l.credito
        ? "credito"
        : "diario";

/** Compra no cartão se chama Crédito, como na tabela do Mês. */
const nomeDoTipo = (l: Lancamento) =>
  l.tipo === "DIARIO" && l.credito ? "Crédito" : NOME_DO_TIPO[l.tipo];
