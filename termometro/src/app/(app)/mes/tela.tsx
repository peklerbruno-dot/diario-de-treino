"use client";

import { useEffect, useRef, useState } from "react";
import { Calendario } from "@/componentes/calendario";
import { FolhaDeLancamento } from "@/componentes/folha-de-lancamento";
import { FolhaDoDia } from "@/componentes/folha-do-dia";
import { IconeCalendario, IconeLista } from "@/componentes/icones";
import {
  Aviso,
  Botao,
  Cartao,
  Dinheiro,
  Linha,
  Seta,
  Sobrescrito,
  Subtitulo,
  Titulo,
} from "@/componentes/pecas";
import { PrevisaoDoDia } from "@/componentes/previsao-do-dia";
import { LembreteDeConferencia } from "@/componentes/conferir-com-o-banco";
import { LembreteDoFaturamento } from "@/componentes/confirmar-faturamento";
import { Vencidos } from "@/componentes/vencidos";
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
import {
  CHAVE_DO_CARTAO,
  faturaPorDia,
  faturasDoCartao,
  lerCartao,
  limiteUsado,
  type DiaDeFatura,
} from "@/lib/fatura";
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
  const [lancando, setLancando] = useState(false);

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

  // As faturas ainda não pagas: de lá saem o vencimento mais perto e o limite livre.
  const aPagar = cartao
    ? faturasDoCartao(
        lancamentosVivos(estado),
        cartao,
        agora,
        estado.usuario?.id ?? "dono",
      ).filter((f) => f.estado !== "paga")
    : [];
  const vencimento = aPagar.map((f) => f.vencimento).sort()[0] ?? null;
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

      <div className="mt-4 flex items-center justify-between gap-3">
        <Botao
          tipo="primario"
          onClick={() => setLancando(true)}
          className="!px-5"
        >
          + Lançar
        </Botao>
        <AlternarVisao visao={visao} aoTrocar={setVisao} />
      </div>

      {/* No computador, o rodapé sobe para o lado da tabela. Empilhado, ele
          ficava depois de trinta linhas — e é justamente o resumo que se quer
          olhar junto com elas, não depois delas. */}
      <div className="mt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-6">
        <div>
          <Vencidos agora={agora} />
          <LembreteDeConferencia agora={agora} />
          <LembreteDoFaturamento agora={agora} />
          {visao === "lista" ? (
            <ListaDeDias
              mes={doMes}
              hoje={agora}
              aoAbrirDia={(d) => setDiaAberto(d.data)}
              faturas={faturas}
              vencimento={vencimento}
              limiteLivreCents={limiteLivreCents}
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

      {lancando && (
        <FolhaDeLancamento data={agora} aoFechar={() => setLancando(false)} />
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
  faturas,
  vencimento,
  limiteLivreCents,
}: {
  mes: MesCalculado;
  hoje: string;
  aoAbrirDia: (dia: DiaCalculado) => void;
  /** Nulo quando não há cartão cadastrado. */
  faturas: DiaDeFatura[] | null;
  /** Quando vence a próxima fatura a pagar, se houver. */
  vencimento: string | null;
  /** O limite que ainda está livre, quando o cartão tem limite cadastrado. */
  limiteLivreCents: number | null;
}) {
  const linhaDeHoje = useRef<HTMLTableRowElement>(null);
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
  const cab =
    "sticky top-[env(safe-area-inset-top,0px)] z-10 border-b border-linha bg-cartao pt-3 pb-2 pl-1 text-right text-[0.6875rem] font-medium";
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
      <div className="overflow-clip rounded-cartao bg-cartao pb-1 shadow-cartao">
        {/* Larguras em proporção, e não conforme o conteúdo: deixada solta, a
            coluna do dia engolia toda a sobra numa tela de computador. */}
        <table className="tabular w-full table-fixed border-separate border-spacing-0">
          <colgroup>
            {["w-[21%]", "w-[19%]", "w-[19%]", "w-[18%]", "w-[23%]"].map(
              (w) => (
                <col key={w} className={w} />
              ),
            )}
          </colgroup>
          <thead>
            <tr className="uppercase tracking-wide text-fosco">
              <th
                scope="col"
                className="sticky top-[env(safe-area-inset-top,0px)] z-10 border-b border-linha bg-cartao pt-3 pb-2 pl-3.5 text-left text-[0.6875rem] font-medium"
              >
                Dia
              </th>
              <th scope="col" className={cab}>
                Entra
              </th>
              <th scope="col" className={cab}>
                Déb/Pix
              </th>
              <th scope="col" className={cab}>
                Diário
              </th>
              <th
                scope="col"
                className="sticky top-[env(safe-area-inset-top,0px)] z-10 border-b border-linha bg-cartao pt-3 pb-2 pl-1 pr-3.5 text-right text-[0.6875rem] font-medium"
              >
                {comCartao ? "Conta" : "Saldo"}
              </th>
            </tr>
          </thead>
          <tbody>
            {mes.dias.map((dia, i) => {
              const ehHoje = dia.data === agora;
              const futuro = dia.data > agora;
              const valor = valorDe(i);
              // Só destaca a Conta quando há o que destacar: no vermelho. Uma
              // faixa verde igual de cima a baixo parecia botão e não dizia nada.
              const cor =
                valor < 0
                  ? classeDoSaldo(corDoSaldo(valor, faixa))
                  : "bg-transparent";
              return (
                // A linha inteira abre o dia — o número, qualquer valor, o saldo,
                // e o branco entre eles. O clique mora aqui, e o botão do dia fica
                // sem ação própria: ele existe para o teclado e o leitor de tela
                // terem um alvo com nome, e o clique dele sobe até a linha.
                <tr
                  key={dia.data}
                  ref={ehHoje ? linhaDeHoje : undefined}
                  onClick={() => aoAbrirDia(dia)}
                  className="cursor-pointer hover:bg-papel"
                >
                  <td className="py-[3px] pl-3.5 pr-0.5">
                    <button
                      type="button"
                      aria-label={`${ehHoje ? "Hoje, dia" : "Dia"} ${dia.dia}, ${nomeDoDiaDaSemana(
                        dia.data,
                      )}. ${comCartao ? "Conta" : "Saldo"} ${comCifrao(valor)}. Abrir para lançar ou conferir.`}
                      className="flex w-full py-1 text-left text-[0.8125rem]"
                    >
                      <span
                        className={`flex items-baseline gap-0.5 whitespace-nowrap rounded-[8px] px-1 py-0.5 ${
                          ehHoje
                            ? "bg-saldo font-bold text-saldo-tinta"
                            : futuro
                              ? "text-fosco"
                              : ""
                        }`}
                      >
                        <span className={ehHoje ? "" : "font-medium"}>
                          {dia.dia}
                        </span>
                        <span
                          className={`text-[0.625rem] ${ehHoje ? "text-saldo-tinta opacity-75" : "text-fosco"}`}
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
                    cents={debitoDoDia(dia)}
                    classe="text-saida"
                    fraco={futuro}
                  />
                  <Valor
                    cents={diarioDoDia(dia)}
                    classe={comCartao ? "text-grafite" : "text-diario"}
                    fraco={futuro}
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
          <tfoot>
            <tr className="font-semibold">
              <th
                scope="row"
                className="border-t-2 border-regua py-2 pl-3.5 text-left text-[0.7812rem] font-semibold"
              >
                Total
              </th>
              <TotalDaColuna cents={t.entradasCents} classe="text-entrada" />
              <TotalDaColuna cents={totalDebito} classe="text-saida" />
              <TotalDaColuna
                cents={totalDiario}
                classe={comCartao ? "text-grafite" : "text-diario"}
              />
              <TotalDaColuna
                cents={t.saldoFechamentoCents}
                classe="text-tinta"
                ultimo
              />
            </tr>
            {comCartao && ultimo && (
              <>
                <tr>
                  <th
                    scope="row"
                    colSpan={3}
                    className="pb-1 pl-3.5 text-left text-[0.8438rem] font-semibold"
                  >
                    Fatura do cartão
                    {vencimento && (
                      <span className="ml-1.5 text-[0.75rem] font-normal text-fosco">
                        vence {curta(vencimento)}
                      </span>
                    )}
                  </th>
                  <td
                    colSpan={2}
                    className="pb-1 pr-3.5 text-right text-[1rem] font-bold"
                  >
                    {comCifrao(ultimo.faturaCents)}
                  </td>
                </tr>
                <tr>
                  <th
                    scope="row"
                    colSpan={3}
                    className="pb-2 pl-3.5 text-left text-[0.7812rem] font-normal text-fosco"
                  >
                    Sobra, depois de pagar a fatura
                  </th>
                  <td
                    colSpan={2}
                    className="pb-2 pr-3.5 text-right text-[0.8438rem] font-semibold text-grafite"
                  >
                    {comCifrao(ultimo.livreCents)}
                  </td>
                </tr>
                {limiteLivreCents !== null && (
                  <tr>
                    <th
                      scope="row"
                      colSpan={3}
                      className="pb-2 pl-3.5 text-left text-[0.7812rem] font-normal text-fosco"
                    >
                      Limite livre do cartão
                    </th>
                    <td
                      colSpan={2}
                      className="pb-2 pr-3.5 text-right text-[0.8438rem] font-semibold text-grafite"
                    >
                      {comCifrao(limiteLivreCents)}
                    </td>
                  </tr>
                )}
              </>
            )}
          </tfoot>
        </table>
      </div>
      {comCartao && (
        <p className="mt-2 text-[0.7812rem] leading-snug text-fosco">
          <b>Déb/Pix</b>: tudo o que saiu da conta (contas, Pix, débito).{" "}
          <b>Diário</b>: o que foi no cartão no dia. <b>Conta</b>: o dinheiro na
          conta, como no app do banco. A fatura é a soma do que já foi no cartão
          e ainda não foi paga.
        </p>
      )}
      {comCartao && <PrevisaoDoDia />}
    </>
  );
}

function TotalDaColuna({
  cents,
  classe,
  ultimo = false,
}: {
  cents: number;
  classe: string;
  ultimo?: boolean;
}) {
  return (
    <td
      className={`whitespace-nowrap border-t-2 border-regua py-2 pl-1 text-right text-[0.7812rem] ${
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
}: {
  cents: number;
  classe: string;
  fraco: boolean;
}) {
  return (
    <td
      className={`whitespace-nowrap py-[3px] pl-1 text-right text-[0.7812rem] ${classe} ${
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
        <Linha rotulo="Débito/Pix" detalhe="contas, Pix e débito">
          <Dinheiro cents={t.saidasCents} papel="saida" />
        </Linha>
        <Linha rotulo="Diário">
          <Dinheiro cents={t.diarioCents} papel="diario" />
        </Linha>
        <Linha rotulo="Saiu no total" detalhe="débito/Pix + diário">
          <span className="tabular text-[0.9375rem]">
            {comCifrao(t.saidaTotalCents)}
          </span>
        </Linha>
        <Linha rotulo="Média por dia" detalhe={`${mes.dias.length} dias`}>
          <span className="tabular text-[0.9375rem]">
            {comCifrao(t.mediaDiariaCents)}
          </span>
        </Linha>
        {t.creditoCents > 0 && (
          <Linha rotulo="No crédito" detalhe="vai para a fatura, fora do saldo">
            <span className="tabular text-[0.9375rem]">
              {comCifrao(t.creditoCents)}
            </span>
          </Linha>
        )}
        <Linha rotulo="Entrada sua" detalhe="sem repasse de fora">
          <span className="tabular text-[0.9375rem]">
            {comCifrao(t.entradaPropriaCents)}
          </span>
        </Linha>
        <Linha rotulo="Investido">
          <span className="tabular text-[0.9375rem]">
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

      {t.investidoPercent === null && t.investidoCents > 0 && (
        <p className="mt-2 px-1 text-[0.7812rem] leading-snug text-fosco">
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
        className="text-[0.8438rem] text-grafite underline"
      >
        {copiado
          ? "Copiado — é só colar na conversa"
          : "Copiar o acerto para mandar"}
      </button>
    </div>
  );
}
