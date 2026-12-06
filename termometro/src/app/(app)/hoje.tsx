"use client";

import { useEffect, useState } from "react";
import { AtalhosRapidos } from "@/componentes/atalhos-rapidos";
import { FolhaDeLancamento } from "@/componentes/folha-de-lancamento";
import { LancarPorValor } from "@/componentes/lancar-por-valor";
import { Marca } from "@/componentes/marca";
import {
  Botao,
  Cartao,
  CampoDeValor,
  Dinheiro,
  Selo,
  Sobrescrito,
  Subtitulo,
  Titulo,
} from "@/componentes/pecas";
import { useAnoCalculado } from "@/componentes/usar-loja";
import {
  curta,
  diasNoMes,
  hoje,
  montarData,
  nomeDoDiaDaSemana,
  nomeDoMes,
  partesDaData,
} from "@/lib/datas";
import { comCifrao, paraCentavos } from "@/lib/dinheiro";
import {
  previstosVencidos,
  primeiroDiaNoVermelho,
  sobraPorDia,
  type AnoCalculado,
} from "@/lib/calculo";
import {
  guardarSaldoInicial,
  lancamentosVivos,
  loja,
  saldoInicialExplicito,
  type Estado,
} from "@/lib/loja";
import Link from "next/link";
import { useEstado } from "@/componentes/usar-loja";
import {
  faturaPorDia,
  CHAVE_DO_CARTAO,
  faturasDoCartao,
  lerCartao,
} from "@/lib/fatura";
import { NOME_DO_TIPO, type Tipo } from "@/lib/tipos";

/**
 * A tela de abrir o app.
 *
 * Quem abre isto está quase sempre com o celular na mão depois de gastar algo,
 * e quer duas respostas: quanto eu tenho, e quanto ainda posso gastar hoje. O
 * resto do app responde o mês e o ano; esta tela responde agora.
 */
export function TelaDeHoje() {
  const agora = hoje();
  const { ano, mes, dia } = partesDaData(agora);
  const [lancando, setLancando] = useState<Tipo | null>(null);

  const anoCalculado = useAnoCalculado(ano);
  const anoSeguinte = useAnoCalculado(ano + 1);
  const estado = useEstado();
  const { carregado, sincronizou } = estado;
  // Até a primeira sincronização terminar, o saldo é o que o aparelho guardou
  // da última visita, e pode estar atrás do servidor. Dizer isso é melhor do que
  // jurar um número que um minuto depois muda. Passados alguns segundos sem
  // resposta (sem sinal), vale o que há, sem aviso.
  const [esperou, setEsperou] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setEsperou(true), 2500);
    return () => clearTimeout(t);
  }, []);
  const atualizando = !sincronizou && !esperou;
  const doMes = anoCalculado.meses[mes - 1];
  const doDia = doMes.dias[dia - 1];

  // Antes de os dados do aparelho entrarem, o saldo seria R$ 0 e a grade seria
  // a genérica — dois instantes de informação errada. O esqueleto ocupa o
  // mesmo espaço e some quando os números de verdade chegam.
  if (!carregado) return <EsqueletoDeHoje />;

  // O que já foi comprado no crédito e ainda vai sair da conta: o "Na conta"
  // continua sendo o extrato do banco, e o livre é o que sobra depois disso.
  const cartao = lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  // Só conta o que já foi comprado: uma parcela de daqui a três meses ainda não
  // pesa na sobra de hoje (ela entra no dia em que cai).
  const fimDoMes = montarData(ano, mes, diasNoMes(ano, mes));
  const [naFaturaAgora, naFaturaNoFim] = cartao
    ? faturaPorDia(
        [agora, fimDoMes],
        [doDia.saldoCents, doMes.totais.saldoFechamentoCents],
        lancamentosVivos(estado),
        cartao,
        estado.usuario?.id ?? "dono",
      )
    : [{ faturaCents: 0 }, { faturaCents: 0 }];
  const aindaAgora = naFaturaAgora.faturaCents;
  const aindaNoFim = naFaturaNoFim.faturaCents;
  const livreAgoraCents = doDia.saldoCents - aindaAgora;
  const livreNoFimCents = doMes.totais.saldoFechamentoCents - aindaNoFim;

  return (
    <div>
      {/* No computador a marca já está no menu do lado. */}
      <div className="mb-4 lg:hidden">
        <Marca />
      </div>
      <p className="text-[13px] text-fosco">{nomeDoDiaDaSemana(agora)}</p>
      <Titulo className="mt-0.5">
        {dia} de {nomeDoMes(mes)}
      </Titulo>

      <PrimeiroUso ano={ano} />

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div>
          <Cartao escuro className="mt-4 px-5 py-4">
            <Sobrescrito escuro>
              {aindaAgora > 0 ? "Sobra" : "Saldo agora"}
              {atualizando && (
                <span className="ml-2 normal-case tracking-normal">
                  atualizando…
                </span>
              )}
            </Sobrescrito>
            <p
              className={`mt-1 transition-opacity ${atualizando ? "opacity-40" : ""}`}
            >
              <Dinheiro
                cents={aindaAgora > 0 ? livreAgoraCents : doDia.saldoCents}
                tamanho="gigante"
              />
            </p>
            {aindaAgora > 0 && (
              <p className="mt-2 text-[13px] text-heroi-fosco">
                Dinheiro na conta{" "}
                <b className="tabular whitespace-nowrap text-heroi-tinta">
                  {comCifrao(doDia.saldoCents)}
                </b>
                {", menos a fatura de "}
                <b className="tabular whitespace-nowrap text-heroi-tinta">
                  {comCifrao(aindaAgora)}
                </b>
              </p>
            )}
            <p className="mt-2 text-[13px] text-heroi-fosco">
              No fim de {nomeDoMes(mes)}
              {aindaNoFim > 0 ? ", já sem a fatura e" : ","} com o diário
              previsto:{" "}
              <b className="tabular whitespace-nowrap text-heroi-tinta">
                {comCifrao(livreNoFimCents)}
              </b>
            </p>
            <DaPorDia
              ano={anoCalculado}
              agora={agora}
              comprometidoCents={aindaNoFim}
            />
          </Cartao>

          <AvisoDoVermelho
            ano={anoCalculado}
            proximo={anoSeguinte}
            agora={agora}
          />
          <FaturaAberta agora={agora} />

          <div className="mt-3 flex gap-2">
            <Botao
              onClick={() => setLancando("ENTRADA")}
              className="flex-1 !text-[15px]"
            >
              + Entrada
            </Botao>
            <Botao
              onClick={() => setLancando("SAIDA")}
              className="flex-1 !text-[15px]"
            >
              + Saída
            </Botao>
            <Botao
              tipo="primario"
              onClick={() => setLancando("DIARIO")}
              className="flex-1 !text-[15px]"
            >
              + Diário
            </Botao>
          </div>

          <AtalhosRapidos data={agora} />
          <LancarPorValor data={agora} />
        </div>

        <section className="mt-6 lg:mt-4">
          <Vencidos agora={agora} />

          <Subtitulo className="mb-2">Lançado hoje</Subtitulo>
          {doDia.lancamentos.length === 0 ? (
            <Cartao className="px-4 py-3.5">
              <p className="text-[14.5px] text-grafite">
                Nada ainda. Toque num valor em <b>Gastei</b>, ou em{" "}
                <b>+ Diário</b>.
              </p>
            </Cartao>
          ) : (
            <Cartao className="px-4 py-1">
              {doDia.lancamentos.map((l) => (
                <div
                  key={l.id}
                  className="flex items-baseline justify-between gap-3 border-b border-linha py-2.5 last:border-b-0"
                >
                  {/* `truncate`: uma observação comprida termina em …, em vez
                      de esticar a página inteira para o lado. */}
                  <span className="min-w-0 truncate text-[14.5px]">
                    <span className={l.previsto ? "text-grafite" : ""}>
                      {l.nota || NOME_DO_TIPO[l.tipo]}
                    </span>
                    {l.credito && <Selo tom="quieto">crédito</Selo>}
                    {l.previsto && (
                      <Selo tom="quieto">
                        {doDia.diarioPrevistoFora && l.tipo === "DIARIO"
                          ? doDia.diarioSubstituido
                            ? "substituído"
                            : "estimativa"
                          : "previsto"}
                      </Selo>
                    )}
                  </span>
                  <Dinheiro
                    cents={l.valorCents}
                    papel={corDe(l.tipo)}
                    className={
                      l.previsto &&
                      doDia.diarioPrevistoFora &&
                      l.tipo === "DIARIO"
                        ? doDia.diarioSubstituido
                          ? "line-through opacity-60"
                          : "opacity-60"
                        : undefined
                    }
                  />
                </div>
              ))}
            </Cartao>
          )}
        </section>
      </div>

      {lancando && (
        <FolhaDeLancamento
          data={agora}
          tipoInicial={lancando}
          aoFechar={() => setLancando(null)}
        />
      )}
    </div>
  );
}

const corDe = (tipo: Tipo) =>
  tipo === "ENTRADA" ? "entrada" : tipo === "SAIDA" ? "saida" : "diario";

/**
 * A frase que a planilha nunca soube dizer: quanto dá por dia.
 *
 * É o fechamento previsto do mês — que já desconta tudo o que ainda vem —
 * dividido pelos dias que faltam. Quem abre o app depois de um gasto quer
 * exatamente isto: "posso ou não posso?".
 */
function DaPorDia({
  ano,
  agora,
  comprometidoCents,
}: {
  ano: AnoCalculado;
  agora: string;
  comprometidoCents: number;
}) {
  const sobra = sobraPorDia(ano, agora, comprometidoCents);
  if (!sobra) return null;

  if (sobra.noVermelho) {
    return (
      <p className="mt-1 text-[13px] text-heroi-fosco">
        O mês já fecha abaixo de zero — cada gasto agora aprofunda.
      </p>
    );
  }

  if (sobra.porDiaCents === 0) {
    // Fecha em zero ou com uns trocados: não é vermelho, mas não dá um real
    // por dia. Dizer "abaixo de zero" aqui seria mentira; dizer "dá R$ 0" também.
    return (
      <p className="mt-1 text-[13px] text-heroi-fosco">
        Sobra menos de R$ 1 por dia até o fim do mês
        {sobra.gastoDeHojeCents > 0 ? (
          <>
            {" "}
            — hoje já foi{" "}
            <b className="tabular text-heroi-tinta">
              {comCifrao(sobra.gastoDeHojeCents)}
            </b>
          </>
        ) : null}
        .
      </p>
    );
  }

  return (
    <p className="mt-1 text-[13px] text-heroi-fosco">
      Dá{" "}
      <b className="tabular text-heroi-tinta">{comCifrao(sobra.porDiaCents)}</b>{" "}
      por dia até o fim do mês
      {sobra.gastoDeHojeCents > 0 ? (
        <>
          {" "}
          — hoje já foi{" "}
          <b className="tabular text-heroi-tinta">
            {comCifrao(sobra.gastoDeHojeCents)}
          </b>
        </>
      ) : null}
      .
    </p>
  );
}

/**
 * Uma linha, e só quando existe: quanto está na fatura do cartão e quando ela
 * vence. A compra no crédito não mexe no "Saldo agora", então sem esta linha ela
 * sumiria de vista até o dia de pagar.
 */
function FaturaAberta({ agora }: { agora: string }) {
  const estado = useEstado();
  const cartao = lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  if (!cartao) return null;
  const abertas = faturasDoCartao(
    lancamentosVivos(estado),
    cartao,
    agora,
    estado.usuario?.id ?? "dono",
  ).filter((f) => f.estado !== "paga");
  // A que mais pesa agora: a fechada que espera pagamento, senão a aberta.
  const maisPerto = [...abertas].sort((a, b) =>
    a.vencimento.localeCompare(b.vencimento),
  )[0];
  const f = abertas.find((x) => x.estado === "fechada") ?? maisPerto;
  if (!f) return null;
  return (
    <Link
      href="/fatura"
      className="mt-2 block text-[13px] leading-snug text-grafite underline"
    >
      Fatura do cartão: <b className="tabular">{comCifrao(f.totalCents)}</b>,
      vence em {curta(f.vencimento)}
    </Link>
  );
}

/** O aviso que o motor sempre soube dar e nenhuma tela mostrava. */
function AvisoDoVermelho({
  ano,
  proximo,
  agora,
}: {
  ano: AnoCalculado;
  proximo: AnoCalculado;
  agora: string;
}) {
  // Em novembro, o vermelho de janeiro também é "daqui para a frente".
  const dia =
    primeiroDiaNoVermelho(ano, agora) ?? primeiroDiaNoVermelho(proximo, agora);
  if (!dia) return null;

  return (
    <p className="mt-2 text-[13px] leading-snug text-atencao">
      Se nada mudar, o saldo cruza o zero em <b>{curta(dia.data)}</b> (
      {comCifrao(dia.saldoCents)}).
    </p>
  );
}

/**
 * Os previstos que passaram da data sem ninguém dizer se aconteceram.
 *
 * Cada um distorce o saldo em silêncio: a tela jura que o dinheiro saiu, e
 * talvez não tenha saído. Conferir aqui é um toque por linha — "Aconteceu"
 * confirma, "Não houve" apaga (com desfazer) — e o cartão some sozinho quando
 * não há o que conferir.
 */
function Vencidos({ agora }: { agora: string }) {
  const estado = useEstado();
  const vencidos = previstosVencidos(lancamentosVivos(estado), agora);
  if (vencidos.length === 0) return null;

  const mostrados = vencidos.slice(0, 4);

  return (
    <section className="mb-5">
      <Subtitulo className="mb-2">Aconteceu mesmo?</Subtitulo>
      <Cartao className="px-4 py-1">
        {mostrados.map((l) => (
          <div
            key={l.id}
            className="flex items-center justify-between gap-2 border-b border-linha py-2.5 last:border-b-0"
          >
            <span className="min-w-0">
              <span className="block truncate text-[14.5px]">
                {l.nota || NOME_DO_TIPO[l.tipo]}
              </span>
              <span className="tabular block text-[12.5px] text-fosco">
                {curta(l.data)} · {comCifrao(l.valorCents)}
              </span>
            </span>
            <span className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => loja.confirmarLancamento(l.id)}
                className="min-h-[44px] rounded-full bg-heroi px-3.5 text-[13px] font-semibold text-heroi-tinta"
              >
                Aconteceu
              </button>
              <button
                type="button"
                onClick={() => loja.apagarLancamento(l.id)}
                className="min-h-[44px] rounded-full bg-papel px-3 text-[13px] text-grafite"
              >
                Não houve
              </button>
            </span>
          </div>
        ))}
        {vencidos.length > mostrados.length && (
          <p className="py-2.5 text-[12.5px] text-fosco">
            E mais {vencidos.length - mostrados.length} — estão nos dias do Mês.
          </p>
        )}
        {vencidos.length > 1 && (
          <div className="border-t border-linha py-2.5">
            <button
              type="button"
              onClick={() => {
                for (const l of vencidos) loja.confirmarLancamento(l.id);
              }}
              className="text-[13.5px] font-medium text-tinta underline"
            >
              Aconteceram todos como previsto
            </button>
          </div>
        )}
      </Cartao>
    </section>
  );
}

/**
 * O primeiro passo de uma conta nova: dizer com quanto se começa.
 *
 * Sem isso o saldo abre em zero e o primeiro gasto já põe tudo no vermelho —
 * o app parece quebrado no primeiro minuto. A pergunta é a de hoje, e não a de
 * 1º de janeiro, porque é a que se sabe responder olhando o banco; numa conta
 * vazia as duas dão o mesmo número. Some sozinha assim que houver um saldo
 * guardado ou qualquer lançamento.
 */
function PrimeiroUso({ ano }: { ano: number }) {
  const estado = useEstado();
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  if (!precisaDoComeco(estado, ano)) return null;

  const guardar = () => {
    const cents = paraCentavos(valor || "0");
    if (cents === null) {
      setErro(
        "Não entendi o valor. Digite só o número, como 1500 ou 1.500,00.",
      );
      return;
    }
    guardarSaldoInicial(ano, cents);
  };

  return (
    <Cartao className="mt-4 px-5 py-4">
      <Subtitulo>Para começar: quanto você tem hoje?</Subtitulo>
      <p className="mt-1 text-[14.5px] leading-relaxed text-grafite">
        Some o que está na conta e na carteira. É daqui que o app conta o seu
        saldo, dia a dia.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        className="mt-1 flex items-end gap-2"
      >
        <div className="flex-1">
          <CampoDeValor
            valor={valor}
            aoMudar={(v) => {
              setValor(v);
              setErro(null);
            }}
          />
        </div>
        <Botao submit tipo="primario">
          Começar
        </Botao>
      </form>
      {erro && (
        <p role="alert" className="mt-2 text-[14px] text-atencao">
          {erro}
        </p>
      )}
    </Cartao>
  );
}

function precisaDoComeco(estado: Estado, ano: number): boolean {
  // Antes da primeira conversa com o servidor, "vazio" pode ser só "ainda não
  // chegou": num aparelho novo, o dono veria o convite por um instante.
  if (!estado.carregado || !estado.ultimaSincronizacao) return false;
  if (lancamentosVivos(estado).length > 0) return false;
  return (
    saldoInicialExplicito(estado, ano) === null &&
    saldoInicialExplicito(estado, ano - 1) === null
  );
}

function EsqueletoDeHoje() {
  const bloco = "animate-pulse rounded-folha bg-regua";
  return (
    <div aria-busy="true" aria-label="Carregando">
      <div className="mb-4 lg:hidden">
        <Marca />
      </div>
      <div className={`${bloco} h-3.5 w-20`} />
      <div className={`${bloco} mt-3 h-8 w-56`} />
      <div className="mt-4 h-[172px] animate-pulse rounded-cartao bg-heroi" />
      <div className="mt-3 flex gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${bloco} h-[46px] flex-1`} />
        ))}
      </div>
      <div className={`${bloco} mt-7 h-5 w-24`} />
      <div className="mt-3 grid grid-cols-4 gap-2">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className={`${bloco} h-[50px]`} />
        ))}
      </div>
    </div>
  );
}
