"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Calendario } from "@/componentes/calendario";
import { FolhaDeLancamento } from "@/componentes/folha-de-lancamento";
import { FolhaDoDia } from "@/componentes/folha-do-dia";
import { IconeCalendario, IconeLista } from "@/componentes/icones";
import {
  Aviso,
  Cartao,
  Dinheiro,
  Linha,
  Seta,
  Sobrescrito,
  Subtitulo,
  Titulo,
} from "@/componentes/pecas";
import { useAnoCalculado, useEstado } from "@/componentes/usar-loja";
import type { DiaCalculado, MesCalculado } from "@/lib/calculo";
import {
  curta,
  hoje,
  nomeDoDiaDaSemana,
  nomeDoMes,
  partesDaData,
} from "@/lib/datas";
import { comCifrao, emReais } from "@/lib/dinheiro";
import { classeDoSaldo, corDoSaldo, faixaDoMes } from "@/lib/escala";
import { CHAVE_DO_CARTAO, lerCartao } from "@/lib/fatura";
import { lancamentosVivos } from "@/lib/loja";

type Visao = "lista" | "calendario";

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
  const [visao, setVisao] = useState<Visao>("lista");
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const [creditoEm, setCreditoEm] = useState<string | null>(null);
  const router = useRouter();

  const estado = useEstado();
  const anoCalculado = useAnoCalculado(ano);
  const doMes = anoCalculado.meses[mes - 1];

  const diaSelecionado = diaAberto
    ? doMes.dias.find((d) => d.data === diaAberto)
    : null;

  function andar(passos: number) {
    const bruto = mes - 1 + passos;
    setMes((((bruto % 12) + 12) % 12) + 1);
    setAno(ano + Math.floor(bruto / 12));
  }

  const vazio = estado.carregado && lancamentosVivos(estado).length === 0;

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

      <div className="mt-4 flex items-center justify-between">
        <Sobrescrito>
          {visao === "lista" ? "Dia a dia" : "O mês inteiro"}
        </Sobrescrito>
        <AlternarVisao visao={visao} aoTrocar={setVisao} />
      </div>

      {/* No computador, o rodapé sobe para o lado da tabela. Empilhado, ele
          ficava depois de trinta linhas — e é justamente o resumo que se quer
          olhar junto com elas, não depois delas. */}
      <div className="mt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-6">
        <div>
          {visao === "lista" ? (
            <ListaDeDias
              mes={doMes}
              hoje={agora}
              aoAbrirDia={(d) => setDiaAberto(d.data)}
              aoLancarCredito={(d) =>
                // Sem cartão cadastrado a compra sumiria do saldo e de qualquer
                // fatura: primeiro se cadastram os dias de fechamento e vencimento.
                lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor)
                  ? setCreditoEm(d.data)
                  : router.push("/fatura")
              }
            />
          ) : (
            <Calendario
              mes={doMes}
              hoje={agora}
              aoAbrirDia={(d) => setDiaAberto(d.data)}
            />
          )}
        </div>

        <div className="lg:sticky lg:top-8">
          <Rodape mes={doMes} />
        </div>
      </div>

      {creditoEm && (
        <FolhaDeLancamento
          data={creditoEm}
          tipoInicial="DIARIO"
          noCredito
          aoFechar={() => setCreditoEm(null)}
        />
      )}
      {diaSelecionado && (
        <FolhaDoDia dia={diaSelecionado} aoFechar={() => setDiaAberto(null)} />
      )}
    </div>
  );
}

function AlternarVisao({
  visao,
  aoTrocar,
}: {
  visao: Visao;
  aoTrocar: (v: Visao) => void;
}) {
  return (
    <div className="flex gap-1 rounded-full bg-cartao p-1 shadow-baixa">
      {(
        [
          ["lista", "Lista", IconeLista],
          ["calendario", "Calendário", IconeCalendario],
        ] as const
      ).map(([chave, nome, Icone]) => (
        <button
          key={chave}
          type="button"
          aria-label={nome}
          aria-pressed={visao === chave}
          onClick={() => aoTrocar(chave)}
          className={`flex h-11 w-12 items-center justify-center rounded-full ${
            visao === chave ? "bg-heroi text-heroi-tinta" : "text-fosco"
          }`}
        >
          <Icone />
        </button>
      ))}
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
function ListaDeDias({
  mes,
  hoje: agora,
  aoAbrirDia,
  aoLancarCredito,
}: {
  mes: MesCalculado;
  hoje: string;
  aoAbrirDia: (dia: DiaCalculado) => void;
  aoLancarCredito: (dia: DiaCalculado) => void;
}) {
  const linhaDeHoje = useRef<HTMLTableRowElement>(null);
  const faixa = faixaDoMes(mes.dias.map((d) => d.saldoCents));

  // A lista abre no dia de hoje, e não no dia 1º: quem abre o app está quase
  // sempre olhando para agora, e rolar dezessete linhas toda vez cansa.
  useEffect(() => {
    linhaDeHoje.current?.scrollIntoView({ block: "center" });
  }, [mes.mes, mes.ano]);

  return (
    // Rola de lado quando não cabe: em 320px a coluna Saldo ficava cortada
    // fora da tela, sem nenhum jeito de alcançá-la.
    <div className="fileira overflow-y-hidden rounded-cartao bg-cartao px-2 pb-1 pt-2.5 shadow-cartao">
      {/* Larguras em proporção, e não conforme o conteúdo. Deixada solta, a
          coluna do dia engolia toda a sobra numa tela de computador e os
          números acabavam espalhados na borda direita, longe do dia a que
          pertencem. Em proporção, a tabela tem a mesma forma no celular e na
          tela grande. */}
      {/* 360 px é o piso para as proporções acima caberem sem espremer nada: o
          maior saldo ("196.438") pede uns 79 px, que são os 22% da coluna. Numa
          tela mais estreita a tabela rola por dentro do cartão, e o resto do app
          fica parado. */}
      <table className="tabular w-full min-w-[340px] table-fixed border-collapse">
        <colgroup>
          <col className="w-[17%]" />
          <col className="w-[15%]" />
          <col className="w-[15%]" />
          <col className="w-[13%]" />
          <col className="w-[14%]" />
          <col className="w-[26%]" />
        </colgroup>
        <thead>
          <tr className="text-[10px] uppercase tracking-wide text-fosco">
            <th scope="col" className="pb-2 pl-1.5 text-left font-medium">
              Dia
            </th>
            <th scope="col" className="pb-2 pl-1 text-right font-medium">
              Entrada
            </th>
            <th scope="col" className="pb-2 pl-1 text-right font-medium">
              Saída
            </th>
            <th scope="col" className="pb-2 pl-1 text-right font-medium">
              Diário
            </th>
            <th scope="col" className="pb-2 pl-1 text-right font-medium">
              Crédito
            </th>
            <th scope="col" className="pb-2 pl-1 pr-1.5 text-right font-medium">
              Saldo
            </th>
          </tr>
        </thead>
        <tbody>
          {mes.dias.map((dia) => {
            const ehHoje = dia.data === agora;
            const futuro = dia.data > agora;
            const cor = classeDoSaldo(corDoSaldo(dia.saldoCents, faixa));
            return (
              // A linha inteira abre o dia — o número, qualquer valor, o saldo,
              // e o branco entre eles. Quando só dois pedaços respondiam ao
              // toque, o resto da linha parecia app quebrado: a mesma linha,
              // dois lugares que funcionam e três que não.
              //
              // O clique mora aqui, e o botão do dia fica sem ação própria: ele
              // existe para o teclado e o leitor de tela terem um alvo com
              // nome, e o clique dele sobe até a linha. Cinco botões por linha
              // fariam o leitor de tela anunciar cinco vezes a mesma coisa.
              <tr
                key={dia.data}
                ref={ehHoje ? linhaDeHoje : undefined}
                onClick={() => aoAbrirDia(dia)}
                className="cursor-pointer hover:bg-papel"
              >
                <td className="py-[3px] pl-1.5 pr-1">
                  <button
                    type="button"
                    aria-label={`${ehHoje ? "Hoje, dia" : "Dia"} ${dia.dia}, ${nomeDoDiaDaSemana(
                      dia.data,
                    )}. Saldo ${comCifrao(dia.saldoCents)}. Abrir para lançar ou conferir.`}
                    className="flex w-full py-1 text-left text-[13.5px]"
                  >
                    <span
                      className={`flex items-baseline gap-1 whitespace-nowrap rounded-[8px] px-1.5 py-0.5 ${
                        ehHoje
                          ? "bg-saldo font-bold text-white"
                          : futuro
                            ? "text-fosco"
                            : ""
                      }`}
                    >
                      <span className={ehHoje ? "" : "font-medium"}>
                        {dia.dia}
                      </span>
                      <span
                        className={`text-[10.5px] ${ehHoje ? "text-white/75" : "text-fosco"}`}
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
                />
                <Valor
                  cents={dia.saidaCents}
                  classe="text-saida"
                  fraco={futuro}
                />
                <Valor
                  cents={dia.diarioCents}
                  classe="text-diario"
                  fraco={futuro}
                />
                {/* A coluna que se preenche tocando: a célula abre o lançamento
                    já no crédito, naquele dia. O toque não sobe para a linha. */}
                <td className="py-[3px] pl-1 text-right">
                  <button
                    type="button"
                    aria-label={`Lançar no crédito em ${curta(dia.data)}${
                      dia.creditoCents > 0
                        ? `. Já tem ${comCifrao(dia.creditoCents)}`
                        : ""
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      aoLancarCredito(dia);
                    }}
                    className={`tabular block min-h-[28px] w-full whitespace-nowrap rounded-[8px] text-right text-[12.5px] text-grafite ${
                      futuro ? "opacity-80" : ""
                    }`}
                  >
                    {dia.creditoCents > 0 ? (
                      emReais(dia.creditoCents)
                    ) : (
                      <span aria-hidden className="text-fosco opacity-50">
                        +
                      </span>
                    )}
                  </button>
                </td>
                <td className="py-[3px] pl-1 pr-1.5">
                  <span
                    className={`block w-full rounded-[8px] px-1.5 py-1 text-right text-[13.5px] font-semibold ${cor}`}
                  >
                    {emReais(dia.saldoCents)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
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
}: {
  cents: number;
  classe: string;
  fraco: boolean;
}) {
  return (
    <td
      className={`whitespace-nowrap py-[3px] pl-1 text-right text-[12.5px] ${classe} ${
        fraco ? "opacity-80" : ""
      }`}
    >
      {cents === 0 ? "" : emReais(cents)}
    </td>
  );
}

/** O rodapé da planilha, com as duas contas que lá estavam erradas já certas. */
function Rodape({ mes }: { mes: MesCalculado }) {
  const t = mes.totais;
  return (
    <section className="mt-6 lg:mt-0">
      <Subtitulo className="mb-2">O mês fechado</Subtitulo>
      <Cartao className="px-4 py-1">
        <Linha rotulo="Entradas">
          <Dinheiro cents={t.entradasCents} papel="entrada" />
        </Linha>
        <Linha rotulo="Saídas">
          <Dinheiro cents={t.saidasCents} papel="saida" />
        </Linha>
        <Linha rotulo="Diário">
          <Dinheiro cents={t.diarioCents} papel="diario" />
        </Linha>
        <Linha rotulo="Saída total" detalhe="saídas + diário">
          <span className="tabular text-[15px]">
            {comCifrao(t.saidaTotalCents)}
          </span>
        </Linha>
        <Linha rotulo="Média por dia" detalhe={`${mes.dias.length} dias`}>
          <span className="tabular text-[15px]">
            {comCifrao(t.mediaDiariaCents)}
          </span>
        </Linha>
        {t.creditoCents > 0 && (
          <Linha rotulo="No crédito" detalhe="vai para a fatura, fora do saldo">
            <span className="tabular text-[15px]">
              {comCifrao(t.creditoCents)}
            </span>
          </Linha>
        )}
        <Linha rotulo="Entrada sua" detalhe="sem repasse de fora">
          <span className="tabular text-[15px]">
            {comCifrao(t.entradaPropriaCents)}
          </span>
        </Linha>
        <Linha rotulo="Investido">
          <span className="tabular text-[15px]">
            {comCifrao(t.investidoCents)}
            {t.investidoPercent !== null && (
              <span className="ml-2 text-fosco">
                {t.investidoPercent.toFixed(1).replace(".", ",")}%
              </span>
            )}
          </span>
        </Linha>
        {t.aptoCents > 0 && (
          <Linha rotulo="Apartamento" detalhe="parte da outra pessoa">
            <span className="tabular text-[15px]">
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

      {t.investidoPercent === null && t.investidoCents > 0 && (
        <p className="mt-2 px-1 text-[12.5px] leading-snug text-fosco">
          O percentual investido é medido sobre a sua entrada. Este mês não tem
          nenhuma entrada marcada como dinheiro seu, então não há sobre o que
          medir.
        </p>
      )}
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
        className="text-[13.5px] text-grafite underline"
      >
        {copiado
          ? "Copiado — é só colar na conversa"
          : "Copiar o acerto para mandar"}
      </button>
    </div>
  );
}
