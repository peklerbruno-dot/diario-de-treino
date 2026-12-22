"use client";

import { useEffect, useRef, useState } from "react";
import { FolhaDeLancamento } from "@/componentes/folha-de-lancamento";
import { FolhaDoDia } from "@/componentes/folha-do-dia";
import {
  Aviso,
  Botao,
  Cartao,
  Dinheiro,
  Folha,
  Linha,
  Seta,
  Sobrescrito,
  Subtitulo,
  Titulo,
} from "@/componentes/pecas";
import { PrevisaoDoDia } from "@/componentes/previsao-do-dia";
import { PrimeiroUso, precisaDoComeco } from "@/componentes/primeiro-uso";
import { LembreteDeConferencia } from "@/componentes/conferir-com-o-banco";
import { LembreteDoFaturamento } from "@/componentes/confirmar-faturamento";
import { Vencidos } from "@/componentes/vencidos";
import { useAnoCalculado, useEstado } from "@/componentes/usar-loja";
import type { DiaCalculado, MesCalculado } from "@/lib/calculo";
import {
  curta,
  hoje,
  MESES,
  nomeDoDiaDaSemana,
  nomeDoMes,
  partesDaData,
} from "@/lib/datas";
import { comCifrao, emReais } from "@/lib/dinheiro";
import { classeDoSaldo, corDoSaldo, faixaDoMes } from "@/lib/escala";
import {
  CHAVE_DO_CARTAO,
  faturaPorDia,
  faturasDoCartao,
  lerCartao,
  limiteUsado,
  type DiaDeFatura,
} from "@/lib/fatura";
import { categoriasDe, estiloDaTabela, lancamentosVivos } from "@/lib/loja";
import { ehPagamentoDeFatura } from "@/lib/totais";
import type { Lancamento, Tipo } from "@/lib/tipos";
import { nomeDaCategoria } from "@/lib/categorias";

/**
 * A tela do mês: a mesma coluna de dias da planilha, com o saldo andando linha
 * a linha. O que ela responde, e era a razão de a planilha existir: dá até o
 * fim do mês?
 */
export function TelaDoMes() {
  const agora = hoje();
  const inicial = partesDaData(agora);
  const [ano, setAno] = useState(inicial.ano);
  const [mes, setMes] = useState(inicial.mes);
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const [lancando, setLancando] = useState(false);
  // Tocar num espaço da coluna Entradas, Déb/Pix ou Crédito abre o lançamento já
  // naquele tipo e naquele dia, sem precisar escolher de novo.
  const [lancandoEm, setLancandoEm] = useState<{
    data: string;
    tipo: Tipo;
  } | null>(null);

  // Tocar num valor já lançado abre aquele registro; com mais de um na mesma
  // célula, uma lista curta para escolher qual.
  const [editando, setEditando] = useState<Lancamento | null>(null);
  // O "+ Lançar" de cima está na tela? Quando some (a lista abre no dia de
  // hoje, longe do topo), um igual aparece na linha fixa do fim da tabela.
  const botaoDeCima = useRef<HTMLDivElement>(null);
  const [lancarVisivel, setLancarVisivel] = useState(true);
  useEffect(() => {
    const el = botaoDeCima.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([e]) =>
      setLancarVisivel(e.isIntersecting),
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const [escolhendo, setEscolhendo] = useState<{
    data: string;
    tipo: Tipo;
    lista: Lancamento[];
  } | null>(null);

  const estado = useEstado();
  const anoCalculado = useAnoCalculado(ano);
  const doMes = anoCalculado.meses[mes - 1];
  const cartao = lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  // Dia a dia: o que está na fatura em aberto e o que sobra livre. Sem cartão
  // cadastrado não há fatura, e a tabela continua a de sempre.
  const faturas = cartao
    ? faturaPorDia(
        doMes.dias.map((d) => d.data),
        doMes.dias.map((d) => d.saldoCents),
        lancamentosVivos(estado),
        cartao,
        estado.usuario?.id ?? "dono",
      )
    : null;

  // As faturas ainda não pagas: de lá sai o limite livre.
  const aPagar = cartao
    ? faturasDoCartao(
        lancamentosVivos(estado),
        cartao,
        agora,
        estado.usuario?.id ?? "dono",
      ).filter((f) => f.estado !== "paga")
    : [];
  const limiteLivreCents = cartao?.limiteCents
    ? cartao.limiteCents - limiteUsado(aPagar)
    : null;

  const diaSelecionado = diaAberto
    ? doMes.dias.find((d) => d.data === diaAberto)
    : null;

  function andar(passos: number) {
    const bruto = mes - 1 + passos;
    setMes((((bruto % 12) + 12) % 12) + 1);
    setAno(ano + Math.floor(bruto / 12));
  }

  // Com o "Para começar" na tela, um segundo aviso só disputaria a atenção.
  const vazio =
    estado.carregado &&
    lancamentosVivos(estado).length === 0 &&
    !precisaDoComeco(estado, inicial.ano);

  return (
    <div>
      <header className="flex items-center justify-between gap-2">
        <Seta rotulo="Mês anterior" onClick={() => andar(-1)}>
          ‹
        </Seta>
        <Titulo>
          {nomeDoMes(mes)} <span className="font-normal text-fosco">{ano}</span>
        </Titulo>
        <Seta rotulo="Próximo mês" onClick={() => andar(1)}>
          ›
        </Seta>
      </header>

      {vazio && (
        <div className="mt-4">
          <Aviso>
            Ainda não há nada aqui. Em{" "}
            <strong>Ajustes → Importar planilha</strong> dá para trazer uma
            planilha inteira de uma vez; ou toque em <strong>Lançar</strong> e
            registre o primeiro valor.
          </Aviso>
        </div>
      )}

      <div
        ref={botaoDeCima}
        className="mt-4 flex items-center justify-between gap-3"
      >
        <Botao
          tipo="primario"
          onClick={() => setLancando(true)}
          className="!px-5"
        >
          + Lançar
        </Botao>
      </div>

      <PrimeiroUso ano={inicial.ano} />

      {/* No computador, o rodapé sobe para o lado da tabela. Empilhado, ele
          ficava depois de trinta linhas — e é justamente o resumo que se quer
          olhar junto com elas, não depois delas. */}
      <div className="mt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-6">
        <div>
          <Vencidos agora={agora} />
          <LembreteDeConferencia agora={agora} />
          <LembreteDoFaturamento agora={agora} />
          <ListaDeDias
            mes={doMes}
            hoje={agora}
            aoAbrirDia={(d) => setDiaAberto(d.data)}
            aoLancarNoDia={(d, tipo) => {
              const lista = daColuna(d, tipo, !!cartao);
              if (lista.length === 1) setEditando(lista[0]);
              else if (lista.length > 1)
                setEscolhendo({ data: d.data, tipo, lista });
              else setLancandoEm({ data: d.data, tipo });
            }}
            faturas={faturas}
            limiteLivreCents={limiteLivreCents}
            aoLancar={lancarVisivel ? undefined : () => setLancando(true)}
          />
        </div>

        <div className="lg:sticky lg:top-8">
          <Rodape mes={doMes} comCartao={!!cartao} />
        </div>
      </div>

      {lancando && (
        <FolhaDeLancamento data={agora} aoFechar={() => setLancando(false)} />
      )}
      {lancandoEm && (
        <FolhaDeLancamento
          data={lancandoEm.data}
          tipoInicial={lancandoEm.tipo}
          noCredito={lancandoEm.tipo === "DIARIO" && cartao ? true : undefined}
          aoFechar={() => setLancandoEm(null)}
        />
      )}
      {editando && (
        <FolhaDeLancamento
          data={editando.data}
          lancamento={editando}
          aoFechar={() => setEditando(null)}
        />
      )}
      {escolhendo && (
        <Folha
          titulo={`Dia ${Number(escolhendo.data.slice(8))}`}
          aoFechar={() => setEscolhendo(null)}
        >
          <Cartao className="px-4 py-1">
            {escolhendo.lista.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setEscolhendo(null);
                  setEditando(l);
                }}
                className="flex min-h-[48px] w-full items-baseline justify-between gap-3 border-b border-linha py-2.5 text-left last:border-b-0"
              >
                <span className="min-w-0 truncate text-[0.9375rem]">
                  {l.nota || nomeDaCategoria(categoriasDe(estado), l.categoria)}
                  {l.previsto && (
                    <span className="ml-1.5 text-[0.75rem] text-fosco">
                      previsto
                    </span>
                  )}
                </span>
                <span className="tabular whitespace-nowrap text-[0.9375rem] font-semibold">
                  {comCifrao(l.valorCents)}
                </span>
              </button>
            ))}
          </Cartao>
          <Botao
            onClick={() => {
              const { data, tipo } = escolhendo;
              setEscolhendo(null);
              setLancandoEm({ data, tipo });
            }}
            className="mt-3 w-full"
          >
            + Novo neste dia
          </Botao>
        </Folha>
      )}
      {diaSelecionado && (
        <FolhaDoDia dia={diaSelecionado} aoFechar={() => setDiaAberto(null)} />
      )}
    </div>
  );
}

/**
 * As cinco colunas da planilha, com a coluna do saldo pintada.
 *
 * A mancha de cor é o que a planilha tinha e o app não: dá para ver a forma do
 * mês — onde aperta, onde folga, em que dia vira — antes de ler número nenhum.
 * A cor nunca está sozinha, porque o número está escrito dentro da célula.
 *
 * Célula vazia quer dizer zero, como na planilha. O travessão que havia ali
 * antes era ruído repetido trinta vezes: o olho já lê o branco como "não teve".
 */
/**
 * Onde o total e a fatura grudam: logo acima da barra de baixo (a barra tem uns
 * 73 px mais a faixa do gesto do iPhone). O Total fica uma linha acima da
 * Fatura, que tem 44 px. As classes precisam estar escritas por extenso: o
 * Tailwind lê o código como texto.
 */
// A Fatura gruda no fim da tela e cobre a faixa do gesto do iPhone (fica
// mais alta por baixo); o Total gruda logo acima dela. Sem cartão, o Total
// sozinho faz isso.
/**
 * O "+ Lançar" que acompanha a rolagem. Mora na linha fixa do fim da tabela, e
 * não flutuando por cima dela: um botão solto cobriria justamente os valores
 * da coluna da Conta. Sem cartão, a linha é a do Total, mais estreita, e o
 * botão vira só um "+".
 */
function LancarNoRodape({
  aoLancar,
  curto = false,
}: {
  aoLancar: () => void;
  curto?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={aoLancar}
      aria-label="Lançar"
      className={`inline-flex h-9 items-center justify-center rounded-full bg-heroi font-semibold text-heroi-tinta shadow-baixa ${
        curto ? "w-9 text-[1.125rem]" : "px-3.5 text-[0.8125rem]"
      }`}
    >
      {curto ? "+" : "+ Lançar"}
    </button>
  );
}

const FIXO_EMBAIXO =
  "sticky z-10 bottom-0 h-[calc(44px+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)]";
const FIXO_ACIMA_DA_FATURA =
  "sticky z-10 bottom-[calc(env(safe-area-inset-bottom,0px)+44px)]";
const FIXO_TOTAL_SOZINHO =
  "sticky z-10 bottom-0 !pb-[calc(env(safe-area-inset-bottom,0px)+8px)]";

/**
 * Os lançamentos que formam o número de uma célula: a mesma divisão do cálculo
 * do dia (crédito à parte; com cartão, o diário no débito vai para Déb/Pix; a
 * estimativa do diário só quando ainda conta).
 */
function daColuna(dia: DiaCalculado, tipo: Tipo, comCartao: boolean) {
  return dia.lancamentos.filter((l) => {
    const noCredito = l.credito && l.tipo === "DIARIO" && !l.previsto;
    if (l.previsto && l.tipo === "DIARIO" && dia.diarioPrevistoFora)
      return false;
    if (tipo === "ENTRADA") return l.tipo === "ENTRADA";
    if (tipo === "SAIDA")
      return (
        l.tipo === "SAIDA" || (comCartao && l.tipo === "DIARIO" && !noCredito)
      );
    return comCartao ? noCredito : l.tipo === "DIARIO";
  });
}

function ListaDeDias({
  mes,
  hoje: agora,
  aoAbrirDia,
  aoLancarNoDia,
  faturas,
  limiteLivreCents,
  aoLancar,
}: {
  mes: MesCalculado;
  hoje: string;
  aoAbrirDia: (dia: DiaCalculado) => void;
  aoLancarNoDia: (dia: DiaCalculado, tipo: Tipo) => void;
  /** Nulo quando não há cartão cadastrado. */
  faturas: DiaDeFatura[] | null;
  /** O limite que ainda está livre, quando o cartão tem limite cadastrado. */
  limiteLivreCents: number | null;
  /** Presente quando o "+ Lançar" de cima saiu da tela. */
  aoLancar?: () => void;
}) {
  const linhaDeHoje = useRef<HTMLTableRowElement>(null);
  const estado = useEstado();
  const comCartao = faturas !== null;

  // A última coluna é o dinheiro na conta, como no app do banco.
  const valorDe = (i: number) => mes.dias[i].saldoCents;
  const faixa = faixaDoMes(mes.dias.map((_, i) => valorDe(i)));

  // A lista abre no dia de hoje, e não no dia 1º: quem abre o app está quase
  // sempre olhando para agora, e rolar dezessete linhas toda vez cansa.
  useEffect(() => {
    linhaDeHoje.current?.scrollIntoView({ block: "center" });
  }, [mes.mes, mes.ano]);

  const t = mes.totais;
  const ultimo = faturas ? faturas[faturas.length - 1] : null;
  const fixoDoTotal =
    comCartao && ultimo ? FIXO_ACIMA_DA_FATURA : FIXO_TOTAL_SOZINHO;
  const cab =
    "sticky top-8 z-10 before:absolute before:inset-x-0 before:bottom-full before:h-20 before:bg-cartao before:content-[''] border-b border-linha bg-cartao pt-3 pb-2 pl-1 text-right text-[0.75rem] font-semibold valor";
  // Com cartão, "Déb/Pix" é tudo o que saiu da conta (contas, Pix, débito) e
  // "Diário" é o que foi no cartão. Sem cartão, são as duas colunas de sempre.
  const debitoDoDia = (d: DiaCalculado) =>
    d.saidaCents + (comCartao ? d.diarioCents : 0);
  const diarioDoDia = (d: DiaCalculado) =>
    comCartao ? d.creditoCents : d.diarioCents;
  const totalDebito = t.saidasCents + (comCartao ? t.diarioCents : 0);
  const totalDiario = comCartao ? t.creditoCents : t.diarioCents;

  return (
    <>
      {/* Rola de lado quando não cabe: em 320px a última coluna ficava cortada
          fora da tela, sem nenhum jeito de alcançá-la. */}
      <div className="overflow-clip rounded-cartao bg-cartao pb-1 shadow-cartao max-lg:-mx-4 max-lg:rounded-none max-lg:shadow-none">
        {/* Larguras em proporção, e não conforme o conteúdo: deixada solta, a
            coluna do dia engolia toda a sobra numa tela de computador. */}
        <table
          data-estilo={estiloDaTabela(estado)}
          className="tabular w-full table-fixed border-separate border-spacing-0"
        >
          <colgroup>
            {["w-[21%]", "w-[19%]", "w-[19%]", "w-[18%]", "w-[23%]"].map(
              (w) => (
                <col key={w} className={w} />
              ),
            )}
          </colgroup>
          <thead>
            <tr className="text-tinta">
              <th
                scope="col"
                className="sticky top-8 z-10 before:absolute before:inset-x-0 before:bottom-full before:h-20 before:bg-cartao before:content-[''] border-b border-linha bg-cartao pt-3 pb-2 pl-3.5 text-left text-[0.75rem] font-semibold"
              >
                {/* O nome do mês fica no topo, que some ao rolar; aqui ele vai
                    junto com a tabela e diz sempre de que mês são os dias. */}
                <span className="sr-only">Dia de </span>
                {MESES[mes.mes - 1].replace(/^./, (c) => c.toUpperCase())}
              </th>
              <th scope="col" className={cab}>
                Entradas
              </th>
              <th scope="col" className={cab}>
                Déb/Pix
              </th>
              <th scope="col" className={cab}>
                {comCartao ? "Crédito" : "Diário"}
              </th>
              <th
                scope="col"
                className="sticky top-8 z-10 before:absolute before:inset-x-0 before:bottom-full before:h-20 before:bg-cartao before:content-[''] border-b border-linha bg-cartao pt-3 pb-2 pl-1 pr-3.5 text-right text-[0.75rem] font-semibold"
              >
                Conta
              </th>
            </tr>
          </thead>
          <tbody>
            {mes.dias.map((dia, i) => {
              const ehHoje = dia.data === agora;
              const futuro = dia.data > agora;
              const valor = valorDe(i);
              // Só destaca a Conta quando há o que destacar: no vermelho, como a
              // caneta vermelha do livro-caixa, num fundo rosado leve.
              const cor =
                valor < 0 ? "bg-faltou-1 text-saida" : "bg-transparent";
              return (
                // A linha inteira abre o dia — o número, qualquer valor, o saldo,
                // e o branco entre eles. O clique mora aqui, e o botão do dia fica
                // sem ação própria: ele existe para o teclado e o leitor de tela
                // terem um alvo com nome, e o clique dele sobe até a linha.
                <tr
                  key={dia.data}
                  ref={ehHoje ? linhaDeHoje : undefined}
                  data-hoje={ehHoje ? "" : undefined}
                  onClick={() => aoAbrirDia(dia)}
                  className="cursor-pointer hover:bg-papel"
                >
                  <td className="py-[3px] pl-3.5 pr-0.5">
                    <button
                      type="button"
                      aria-label={`${ehHoje ? "Hoje, dia" : "Dia"} ${dia.dia}, ${nomeDoDiaDaSemana(
                        dia.data,
                      )}. $Conta ${comCifrao(valor)}. Abrir para lançar ou conferir.`}
                      className="flex min-h-[38px] w-full items-center py-1 text-left text-[0.8125rem]"
                    >
                      <span
                        className={`flex items-baseline gap-0.5 whitespace-nowrap rounded-[8px] px-1 py-0.5 ${
                          ehHoje
                            ? "font-bold text-saldo"
                            : futuro
                              ? "text-fosco"
                              : ""
                        }`}
                      >
                        <span className={ehHoje ? "" : "font-medium"}>
                          {dia.dia}
                        </span>
                        <span
                          className={`text-[0.6875rem] ${ehHoje ? "text-saldo" : "text-fosco"}`}
                        >
                          {nomeDoDiaDaSemana(dia.data, true)}
                        </span>
                      </span>
                    </button>
                  </td>
                  <Valor
                    cents={dia.entradaCents}
                    classe="text-entrada"
                    fraco={futuro}
                    rotulo={`Entrada do dia ${dia.dia}`}
                    aoTocar={() => aoLancarNoDia(dia, "ENTRADA")}
                  />
                  <Valor
                    cents={debitoDoDia(dia)}
                    classe="text-saida"
                    fraco={futuro}
                    rotulo={`Débito ou Pix do dia ${dia.dia}`}
                    aoTocar={() => aoLancarNoDia(dia, "SAIDA")}
                  />
                  <Valor
                    cents={diarioDoDia(dia)}
                    classe={comCartao ? "text-credito" : "text-diario"}
                    fraco={futuro}
                    rotulo={`${comCartao ? "Crédito" : "Diário"} do dia ${dia.dia}`}
                    aoTocar={() => aoLancarNoDia(dia, "DIARIO")}
                  />
                  <td className="py-[3px] pl-1 pr-3.5">
                    <span
                      className={`block w-full rounded-[8px] px-1 py-1 text-right text-[0.7812rem] font-semibold ${cor}`}
                    >
                      {emReais(valor)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {/* O total, colado na tabela: a soma de cada coluna e, com cartão, a
              fatura e a sobra — os números que se procura ao fim de olhar os dias. */}
          {/* O total e a fatura, colados no fim da tabela e fixos no fim da tela
              enquanto se rola: são os números que se quer ver o tempo todo. */}
          <tfoot>
            <tr className="font-semibold">
              <th
                scope="row"
                className={`${fixoDoTotal} border-t-[3px] border-double border-tinta bg-cartao py-2 pl-3.5 text-left text-[0.7812rem] font-semibold`}
              >
                {!(comCartao && ultimo) && aoLancar ? (
                  <span className="flex items-center gap-2">
                    Total
                    <LancarNoRodape aoLancar={aoLancar} curto />
                  </span>
                ) : (
                  "Total"
                )}
              </th>
              <TotalDaColuna
                fixo={fixoDoTotal}
                cents={t.entradasCents}
                classe="text-entrada"
              />
              <TotalDaColuna
                fixo={fixoDoTotal}
                cents={totalDebito}
                classe="text-saida"
              />
              <TotalDaColuna
                fixo={fixoDoTotal}
                cents={totalDiario}
                classe={comCartao ? "text-credito" : "text-diario"}
              />
              <TotalDaColuna
                fixo={fixoDoTotal}
                cents={t.saldoFechamentoCents}
                classe="text-tinta"
                ultimo
              />
            </tr>
            {comCartao && ultimo && (
              <tr>
                <th
                  scope="row"
                  colSpan={3}
                  className={`${FIXO_EMBAIXO} bg-cartao pl-3.5 text-left text-[0.9375rem] font-semibold`}
                >
                  {/* O botão fica sozinho à esquerda e o nome junto do valor:
                      colado em "Fatura", "+ Lançar" parecia lançar na fatura. */}
                  {aoLancar ? (
                    <>
                      <span className="sr-only">Fatura</span>
                      <LancarNoRodape aoLancar={aoLancar} />
                    </>
                  ) : (
                    "Fatura"
                  )}
                </th>
                <td
                  colSpan={2}
                  className={`${FIXO_EMBAIXO} whitespace-nowrap bg-cartao pr-3.5 text-right text-[1.0625rem] font-bold`}
                >
                  {aoLancar && (
                    <span
                      aria-hidden
                      className="mr-2 text-[0.9375rem] font-semibold"
                    >
                      Fatura
                    </span>
                  )}
                  {comCifrao(ultimo.faturaCents)}
                </td>
              </tr>
            )}
          </tfoot>
        </table>
      </div>
      {comCartao && ultimo && (
        <div className="mt-2 space-y-0.5 text-[0.875rem] text-grafite">
          <p>
            Sobra, depois de pagar a fatura:{" "}
            <b className="tabular">{comCifrao(ultimo.livreCents)}</b>
          </p>
          {limiteLivreCents !== null && (
            <p>
              Limite livre do cartão:{" "}
              <b className="tabular">{comCifrao(limiteLivreCents)}</b>
            </p>
          )}
        </div>
      )}
      {comCartao && <PrevisaoDoDia />}
    </>
  );
}

function TotalDaColuna({
  fixo,
  cents,
  classe,
  ultimo = false,
}: {
  fixo: string;
  cents: number;
  classe: string;
  ultimo?: boolean;
}) {
  return (
    <td
      className={`${fixo} whitespace-nowrap border-t-[3px] border-double border-tinta bg-cartao py-2 pl-1 text-right text-[0.7812rem] ${
        ultimo ? "pr-3.5" : "pr-0.5"
      } ${classe}`}
    >
      {emReais(cents)}
    </td>
  );
}

/**
 * Uma célula de valor. Vazia quando é zero — a planilha fazia assim, e é o
 * branco que deixa as cifras que existem saltarem da coluna.
 */
function Valor({
  cents,
  classe,
  fraco,
  rotulo,
  aoTocar,
}: {
  cents: number;
  classe: string;
  fraco: boolean;
  rotulo: string;
  aoTocar: () => void;
}) {
  return (
    <td
      onClick={(e) => {
        // O toque na coluna abre o registro daquela célula (ou lança um novo
        // naquele tipo, se ela está vazia); não abre a folha do dia.
        e.stopPropagation();
        aoTocar();
      }}
      // "title", e não aria-label: o leitor de tela continua lendo o valor da
      // célula. Pelo teclado, o botão do dia abre a folha com os três tipos.
      title={rotulo}
      className={`valor cursor-pointer whitespace-nowrap py-[3px] pl-1 text-right text-[0.7812rem] ${classe} ${
        fraco ? "opacity-80" : ""
      }`}
    >
      {cents === 0 ? "" : emReais(cents)}
    </td>
  );
}

/**
 * O rodapé da planilha: o mês inteiro em poucas linhas.
 *
 * Com o cartão, o gasto do dia a dia é o Crédito; o Débito/Pix junta contas,
 * Pix e débito (como a coluna da tabela). O Gasto total é os dois juntos, sem o
 * pagamento da fatura (as compras dela já estão no Crédito) e sem o que foi
 * investido (sai da conta, mas não é gasto), e a Média por dia
 * é o gasto do dia a dia (crédito e débito) dividido pelos dias do mês.
 */
function Rodape({ mes, comCartao }: { mes: MesCalculado; comCartao: boolean }) {
  const t = mes.totais;
  const pagamentosDeFatura = comCartao
    ? mes.dias
        .flatMap((d) => d.lancamentos)
        .filter(ehPagamentoDeFatura)
        .reduce((soma, l) => soma + l.valorCents, 0)
    : 0;
  const debitoPix = t.saidasCents + (comCartao ? t.diarioCents : 0);
  // Investimento sai da conta, mas não é gasto: fica de fora (tem linha própria).
  const gastoTotal =
    (comCartao
      ? debitoPix + t.creditoCents - pagamentosDeFatura
      : t.saidaTotalCents) - t.investidoCents;
  const mediaPorDia = comCartao
    ? Math.floor((t.diarioCents + t.creditoCents) / mes.dias.length / 100) * 100
    : t.mediaDiariaCents;
  const percentual =
    t.entradaPropriaCents > 0
      ? `${((t.investidoCents / t.entradaPropriaCents) * 100).toFixed(1).replace(".", ",")}% do salário`
      : null;
  return (
    <section className="mt-6 lg:mt-0">
      <Subtitulo className="mb-2">O mês fechado</Subtitulo>
      <Cartao className="px-4 py-1">
        <Linha rotulo="Entradas">
          <Dinheiro cents={t.entradasCents} papel="entrada" />
        </Linha>
        <Linha rotulo="Débito/Pix" detalhe="contas, Pix e débito">
          <Dinheiro cents={debitoPix} papel="saida" />
        </Linha>
        {comCartao ? (
          <Linha rotulo="Crédito" detalhe="compras no cartão">
            <span className="tabular text-[0.9375rem]">
              {comCifrao(t.creditoCents)}
            </span>
          </Linha>
        ) : (
          <Linha rotulo="Diário">
            <Dinheiro cents={t.diarioCents} papel="diario" />
          </Linha>
        )}
        <Linha
          rotulo="Gasto total"
          detalhe={
            comCartao
              ? "débito/Pix + crédito, sem fatura e sem investimento"
              : "débito/Pix + diário, sem investimento"
          }
        >
          <span className="tabular text-[0.9375rem]">
            {comCifrao(gastoTotal)}
          </span>
        </Linha>
        <Linha
          rotulo="Média por dia"
          detalhe={`gasto do dia a dia, ${mes.dias.length} dias`}
        >
          <span className="tabular text-[0.9375rem]">
            {comCifrao(mediaPorDia)}
          </span>
        </Linha>
        <Linha rotulo="Salário" detalhe="o dinheiro que é seu, sem repasse">
          <span className="tabular text-[0.9375rem]">
            {comCifrao(t.entradaPropriaCents)}
          </span>
        </Linha>
        <Linha rotulo="Investido" detalhe={percentual ?? undefined}>
          <span className="tabular text-[0.9375rem]">
            {comCifrao(t.investidoCents)}
          </span>
        </Linha>
        {t.aptoCents > 0 && (
          <Linha rotulo="Apartamento" detalhe="parte da outra pessoa">
            <span className="tabular text-[0.9375rem]">
              {comCifrao(t.aptoCents)}
              <span className="ml-2 text-fosco">
                {comCifrao(t.aptoParteDoOutroCents)}
              </span>
            </span>
          </Linha>
        )}
        {t.aptoCents > 0 && <CopiarAcerto mes={mes} />}
        <Linha rotulo="Saldo no fim do mês" forte>
          <Dinheiro cents={t.saldoFechamentoCents} papel="saldo" />
        </Linha>
      </Cartao>
    </section>
  );
}

/**
 * O acerto do apartamento, pronto para colar na conversa.
 *
 * Todo mês a mesma tarefa: somar as saídas do apartamento, aplicar o rateio e
 * digitar a lista para a outra pessoa. O texto sai daqui inteiro — itens,
 * total e a parte dela — e vai para a área de transferência num toque.
 */
function CopiarAcerto({ mes }: { mes: MesCalculado }) {
  const [copiado, setCopiado] = useState(false);
  const t = mes.totais;

  function copiar() {
    const itens = mes.dias
      .flatMap((d) => d.lancamentos)
      .filter((l) => l.apartamento && l.tipo === "SAIDA")
      .map(
        (l) =>
          `- ${curta(l.data)} ${l.nota ? l.nota + ": " : ""}${comCifrao(l.valorCents)}`,
      );
    const texto = [
      `Apartamento em ${nomeDoMes(mes.mes)} de ${mes.ano}`,
      ...itens,
      `Total: ${comCifrao(t.aptoCents)}`,
      `Sua parte: ${comCifrao(t.aptoParteDoOutroCents)}`,
    ].join("\n");
    void navigator.clipboard?.writeText(texto).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    });
  }

  return (
    <div className="border-b border-linha py-2">
      <button
        type="button"
        onClick={copiar}
        className="inline-flex min-h-[44px] items-center text-[0.8438rem] text-grafite underline"
      >
        {copiado
          ? "Copiado — é só colar na conversa"
          : "Copiar o acerto para mandar"}
      </button>
    </div>
  );
}
