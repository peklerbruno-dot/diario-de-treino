"use client";

import { CHAVE_DO_CARTAO, lerCartao } from "@/lib/fatura";
import Link from "next/link";
import { useState } from "react";
import {
  Aviso,
  Cartao,
  Seta,
  Sobrescrito,
  Subtitulo,
  Titulo,
} from "@/componentes/pecas";
import { useEstado } from "@/componentes/usar-loja";
import { categoriasDe, lancamentosVivos } from "@/lib/loja";
import { hoje, nomeDoMes, partesDaData } from "@/lib/datas";
import { comCifrao } from "@/lib/dinheiro";
import { doPeriodo, totaisPorCategoria } from "@/lib/totais";
import { NOME_DO_TIPO, TIPOS, type Tipo } from "@/lib/tipos";

/**
 * Para onde o dinheiro foi.
 *
 * O saldo responde "quanto sobrou"; esta tela responde "sobrou pouco por quê",
 * que é a pergunta que faz alguém mudar alguma coisa — porque ela aponta um
 * lugar onde dá para mexer.
 *
 * Uma coluna por vez, e não as três juntas: entrada e saída não se comparam na
 * mesma lista, e o que se quer saber é sempre "das minhas saídas, quanto foi
 * para o apartamento", nunca "do meu dinheiro todo".
 */
export function TelaDosTotais() {
  const agora = hoje();
  const inicial = partesDaData(agora);
  const [ano, setAno] = useState(inicial.ano);
  const [mes, setMes] = useState<number | null>(inicial.mes);
  const [tipo, setTipo] = useState<Tipo>("DIARIO");

  const estado = useEstado();
  const categorias = categoriasDe(estado);
  const vivos = lancamentosVivos(estado);
  const lancamentos = doPeriodo(vivos, ano, mes);
  const comCartao = !!lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  const totais = totaisPorCategoria(
    lancamentos,
    categorias,
    tipo,
    hoje(),
    comCartao,
  );

  // O período anterior, para o número ter com o que se comparar: "Mercado
  // R$ 950" não diz nada sozinho; "mês passado 720" diz tudo. Só o número, em
  // cinza — sem seta vermelha, sem alarme.
  const anterior =
    mes === null ? { ano: ano - 1, mes: null } : passoAtras(ano, mes);
  const totaisAnteriores = totaisPorCategoria(
    doPeriodo(vivos, anterior.ano, anterior.mes),
    categorias,
    tipo,
    hoje(),
    comCartao,
  );
  const anteriorDe = new Map(
    totaisAnteriores.categorias.map((c) => [c.id, c.centavos]),
  );
  // O que não tem categoria não cabe em nenhuma linha. Sem mostrar, a soma das
  // linhas não fecha com o total e o dinheiro parece ter sumido.
  const semCategoriaCents =
    totais.totalCents -
    totais.categorias.reduce((soma, c) => soma + c.centavos, 0);
  const linhaSemCategoria = semCategoriaCents > 0 && (
    <Link
      href="/classificar"
      className="mt-2 flex min-h-[48px] items-center justify-between gap-3 rounded-folha bg-cartao px-4 py-2.5 shadow-baixa"
    >
      <span className="text-[0.9375rem]">
        Sem categoria
        <span className="block text-[0.7812rem] text-fosco">
          Tocar para classificar
        </span>
      </span>
      <span className="tabular flex items-center gap-2 text-[0.9375rem] font-semibold">
        {comCifrao(semCategoriaCents)}
        <span aria-hidden className="text-fosco">
          ›
        </span>
      </span>
    </Link>
  );
  const rotuloAnterior = mes === null ? String(ano - 1) : "mês passado";
  // Com o cartão, a coluna Diário é a do Crédito, como no Mês.
  const nomeDo = (t: Tipo) =>
    comCartao && t === "DIARIO" ? "Crédito" : NOME_DO_TIPO[t];
  const unidade = (n: number) =>
    tipo === "ENTRADA"
      ? n === 1
        ? "1 entrada"
        : `${n} entradas`
      : n === 1
        ? "1 compra"
        : `${n} compras`;

  function andar(passos: number) {
    if (mes === null) {
      setAno(ano + passos);
      return;
    }
    const bruto = mes - 1 + passos;
    setMes((((bruto % 12) + 12) % 12) + 1);
    setAno(ano + Math.floor(bruto / 12));
  }

  return (
    <div>
      <Titulo>Totais</Titulo>

      <div className="lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="lg:sticky lg:top-8">
          <header className="mt-3 flex items-center justify-between gap-2">
            <Seta rotulo="Anterior" onClick={() => andar(-1)}>
              ‹
            </Seta>
            <button
              type="button"
              onClick={() => setMes(mes === null ? inicial.mes : null)}
              className="rounded-folha bg-cartao px-4 py-2 text-[1rem] font-medium shadow-baixa"
            >
              {mes === null ? `${ano} inteiro` : `${nomeDoMes(mes)} ${ano}`}
            </button>
            <Seta rotulo="Próximo" onClick={() => andar(1)}>
              ›
            </Seta>
          </header>
          <p className="mt-1.5 text-center text-[0.7812rem] text-fosco">
            Toque no período para{" "}
            {mes === null ? "voltar ao mês" : "ver o ano inteiro"}
          </p>

          <div className="mt-4 flex gap-1.5">
            {TIPOS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tipo === t}
                onClick={() => setTipo(t)}
                className={`min-h-[40px] flex-1 rounded-folha text-[0.9375rem] shadow-baixa ${
                  tipo === t
                    ? "bg-heroi font-semibold text-heroi-tinta"
                    : "bg-cartao text-tinta"
                }`}
              >
                {nomeDo(t)}
              </button>
            ))}
          </div>

          <Cartao className="mt-3 px-5 py-4">
            <Sobrescrito>
              {nomeDo(tipo)}{" "}
              {mes === null ? `em ${ano}` : `em ${nomeDoMes(mes)}`}
            </Sobrescrito>
            <p className="tabular mt-1 text-[2rem] font-bold leading-none tracking-tight">
              {comCifrao(totais.totalCents)}
            </p>
            {totaisAnteriores.totalCents > 0 && (
              <p className="tabular mt-1.5 text-[0.7812rem] text-fosco">
                {rotuloAnterior}: {comCifrao(totaisAnteriores.totalCents)}
              </p>
            )}
            {comCartao && tipo === "SAIDA" && (
              <p className="mt-2 text-[0.7812rem] leading-snug text-fosco">
                O pagamento da fatura não entra aqui: as compras do cartão já
                estão no Crédito.
              </p>
            )}
            {comCartao && tipo === "DIARIO" && (
              <p className="mt-2 text-[0.7812rem] leading-snug text-fosco">
                Inclui as compras no cartão, no dia em que foram feitas.
              </p>
            )}
          </Cartao>
        </div>

        <div>
          {totais.categorias.length === 0 ? (
            <div className="mt-4">
              <Aviso>Nada com categoria nesta coluna no período.</Aviso>
              {linhaSemCategoria}
            </div>
          ) : (
            <section className="mt-5 lg:mt-3">
              <Subtitulo className="mb-2">Por categoria</Subtitulo>
              <Cartao className="px-4 py-1">
                {totais.categorias.map((c) => (
                  <div
                    key={c.id}
                    className="border-b border-linha py-3 last:border-b-0"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-[0.9375rem] font-medium">
                        {c.nome}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="tabular block text-[0.9375rem] font-semibold">
                          {comCifrao(c.centavos)}
                        </span>
                        {anteriorDe.has(c.id) && (
                          <span className="tabular block text-[0.7188rem] text-fosco">
                            {rotuloAnterior}:{" "}
                            {comCifrao(anteriorDe.get(c.id) ?? 0)}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Barra
                        parte={c.parte}
                        tipo={tipo}
                        comCartao={comCartao}
                      />
                      <span className="tabular shrink-0 text-right text-[0.75rem] text-fosco">
                        {c.parte > 0 && c.parte < 0.005
                          ? "<1"
                          : Math.round(c.parte * 100)}
                        % · {unidade(c.quantos)}
                      </span>
                    </div>
                  </div>
                ))}
              </Cartao>
              {linhaSemCategoria}
              <p className="mt-2 px-1 text-[0.7812rem] leading-snug text-fosco">
                % sobre o que tem categoria, previsto incluído.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * A barra é o desenho da mesma fatia que o número ao lado já diz — serve para
 * comparar as linhas de relance. Leva a cor da coluna, a mesma do Mês: verde
 * na Entrada, vermelho no Débito/Pix, azul no Crédito.
 */
function Barra({
  parte,
  tipo,
  comCartao,
}: {
  parte: number;
  tipo: Tipo;
  comCartao: boolean;
}) {
  return (
    <span className="block h-[6px] flex-1 overflow-hidden rounded-full bg-papel">
      <span
        className={`block h-full rounded-full ${
          tipo === "ENTRADA"
            ? "bg-entrada"
            : tipo === "SAIDA"
              ? "bg-saida"
              : comCartao
                ? "bg-credito"
                : "bg-diario"
        }`}
        style={{ width: `${Math.max(parte * 100, parte > 0 ? 2 : 0)}%` }}
      />
    </span>
  );
}

/** O mês de antes, virando o ano quando precisa. */
function passoAtras(ano: number, mes: number): { ano: number; mes: number } {
  return mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 };
}
