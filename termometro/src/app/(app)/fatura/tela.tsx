"use client";

import { useMemo, useState } from "react";
import { FolhaDeLancamento } from "@/componentes/folha-de-lancamento";
import {
  Botao,
  CampoDeValor,
  Cartao,
  Dinheiro,
  Selo,
  Sobrescrito,
  Subtitulo,
  Titulo,
} from "@/componentes/pecas";
import { ConferirComOBanco } from "@/componentes/conferir-com-o-banco";
import { BotaoDeSimular } from "@/componentes/simular-compra";
import { PagarFatura } from "@/componentes/pagar-fatura";
import { PagamentoPadrao } from "@/componentes/pagamento-padrao";
import { PrevisaoDoDia } from "@/componentes/previsao-do-dia";
import { useEstado } from "@/componentes/usar-loja";
import { nomeDaCategoria } from "@/lib/categorias";
import { curta, hoje } from "@/lib/datas";
import { aoReal, comCifrao, paraCentavos, paraOTeclado } from "@/lib/dinheiro";
import {
  CHAVE_DO_CARTAO,
  CHAVE_DO_PAGAMENTO_PADRAO,
  escreverCartao,
  idDaSaidaDaFatura,
  faturasDoCartao,
  lerCartao,
  limiteUsado,
  type Fatura,
} from "@/lib/fatura";
import {
  categoriasDe,
  comprasNascemNoCredito,
  lancamentosVivos,
  loja,
} from "@/lib/loja";
import type { Lancamento } from "@/lib/tipos";

/**
 * A fatura do cartão de crédito.
 *
 * Comprar no crédito não tira dinheiro da conta; tira no vencimento. Esta tela
 * junta o que foi comprado até o fechamento e diz quanto vai sair, e quando. A
 * saída prevista no dia do vencimento é escrita sozinha (ver `lib/fatura`) e
 * aparece em "O que vem", então o saldo do mês já conta com ela.
 */
export function TelaDaFatura() {
  const estado = useEstado();
  const agora = hoje();
  const cartao = lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  const vivos = lancamentosVivos(estado);
  const faturas = useMemo(
    () =>
      cartao
        ? faturasDoCartao(vivos, cartao, agora, estado.usuario?.id ?? "dono")
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [estado.lancamentos, estado.ajustes[CHAVE_DO_CARTAO]?.valor, agora],
  );
  const [editandoCartao, setEditandoCartao] = useState(false);
  const [aberta, setAberta] = useState<Lancamento | null>(null);
  const [comprando, setComprando] = useState(false);
  const [conferindo, setConferindo] = useState(false);

  if (!estado.carregado) return null;

  if (!cartao || editandoCartao) {
    return (
      <div>
        <Sobrescrito>Cartão de crédito</Sobrescrito>
        <Titulo className="mt-0.5">Crédito</Titulo>
        <CadastroDoCartao
          inicial={cartao}
          aoSalvar={() => setEditandoCartao(false)}
          aoCancelar={cartao ? () => setEditandoCartao(false) : undefined}
        />
      </div>
    );
  }

  const emAndamento = faturas.filter((f) => f.estado !== "paga");
  // A que ainda recebe compras é a "fatura aberta"; a que já fechou espera o pagamento.
  const aAberta =
    [...emAndamento].reverse().find((f) => f.estado === "aberta") ?? null;
  const fechadas = emAndamento.filter((f) => f.estado === "fechada");
  const pagas = faturas.filter((f) => f.estado === "paga");
  // As que ainda vão abrir: compras e parcelas já lançadas com data futura.
  const proximas = emAndamento
    .filter((f) => f.estado === "aberta" && f.id !== aAberta?.id)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const comprometido = proximas.reduce((t, f) => t + f.totalCents, 0);

  return (
    <div className="pb-4">
      <Sobrescrito>Cartão de crédito</Sobrescrito>
      <Titulo className="mt-0.5">Crédito</Titulo>

      <Cartao escuro className="mt-4 px-5 py-4">
        <Sobrescrito escuro>Fatura aberta</Sobrescrito>
        <p className="mt-1">
          <Dinheiro cents={aAberta?.totalCents ?? 0} tamanho="gigante" />
        </p>
        <p className="mt-2 text-[0.8125rem] text-heroi-fosco">
          {aAberta ? (
            <>
              Fecha em{" "}
              <b className="text-heroi-tinta">{curta(aAberta.fechamento)}</b> e
              vence em{" "}
              <b className="text-heroi-tinta">{curta(aAberta.vencimento)}</b>.
              Só sai da conta no vencimento.
            </>
          ) : (
            "Nenhuma compra no crédito nesta fatura ainda."
          )}
        </p>
        {cartao.limiteCents ? (
          <LimiteDoCartao
            limiteCents={cartao.limiteCents}
            usadoCents={limiteUsado(faturas)}
          />
        ) : null}
        {aAberta && (
          <button
            type="button"
            onClick={() => setConferindo(true)}
            className="mt-3 inline-flex min-h-[44px] items-center text-[0.875rem] font-medium text-heroi-tinta underline"
          >
            Conferir com o banco
          </button>
        )}
      </Cartao>
      {conferindo && aAberta && (
        <ConferirComOBanco
          fatura={aAberta}
          aoFechar={() => setConferindo(false)}
        />
      )}

      <Botao
        tipo="primario"
        onClick={() => setComprando(true)}
        className="mt-3 w-full"
      >
        + Compra no crédito
      </Botao>
      <BotaoDeSimular className="mt-1" />

      {fechadas.map((f) => (
        <FaturaFechada key={f.id} fatura={f} aoAbrir={setAberta} />
      ))}

      {aAberta && (
        <ListaDeCompras
          titulo="Compras desta fatura"
          fatura={aAberta}
          aoAbrir={setAberta}
        />
      )}

      {proximas.length > 0 && (
        <section className="mt-6">
          <Subtitulo className="mb-2">Próximas faturas</Subtitulo>
          <Cartao className="px-4 py-1">
            {proximas.map((f) => (
              <div
                key={f.id}
                className="flex items-baseline justify-between gap-3 border-b border-linha py-2.5 last:border-b-0"
              >
                <span className="text-[0.9062rem]">
                  Vence em {curta(f.vencimento)}
                  <span className="ml-2 text-[0.7812rem] text-fosco">
                    {quantasCompras(f.compras.length)}
                  </span>
                </span>
                <Dinheiro cents={f.totalCents} papel="neutro" />
              </div>
            ))}
          </Cartao>
          <p className="mt-2 text-[0.8125rem] text-fosco">
            Já comprometido nos próximos meses (parcelas e compras que ainda vão
            cair):{" "}
            <b className="tabular text-grafite">{comCifrao(comprometido)}</b>
          </p>
        </section>
      )}

      {pagas.length > 0 && (
        <section className="mt-6">
          <Subtitulo className="mb-2">Pagas</Subtitulo>
          <Cartao className="px-4 py-1">
            {pagas.slice(0, 6).map((f) => {
              // O pagamento de verdade: o dia e o valor que saíram da conta.
              // Tocar abre a saída, para corrigir o dia, o valor ou desfazer.
              const saida =
                estado.lancamentos[
                  idDaSaidaDaFatura(f.id, estado.usuario?.id ?? "dono")
                ];
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => saida && setAberta(saida)}
                  className="flex min-h-[44px] w-full items-baseline justify-between gap-3 border-b border-linha py-2.5 text-left last:border-b-0"
                >
                  <span className="text-[0.9062rem]">
                    Vencia em {curta(f.vencimento)}
                    <span className="ml-2 text-[0.7812rem] text-fosco">
                      {saida ? `paga em ${curta(saida.data)}` : ""}
                      {" · "}
                      {quantasCompras(f.compras.length)}
                    </span>
                  </span>
                  <Dinheiro
                    cents={saida?.valorCents ?? f.totalCents}
                    papel="neutro"
                  />
                </button>
              );
            })}
          </Cartao>
        </section>
      )}

      <p className="mt-6 text-[0.8125rem] leading-relaxed text-fosco">
        Fecha dia {cartao.fechaDia}, vence dia {cartao.venceDia}
        {cartao.debitoAutomatico ? ", com débito automático" : ""}.{" "}
        <button
          type="button"
          onClick={() => setEditandoCartao(true)}
          className="inline-flex min-h-[44px] items-center underline"
        >
          Mudar os dias
        </button>
        .
      </p>

      <PagamentoPadrao />
      <PrevisaoDoDia />

      {comprando && (
        <FolhaDeLancamento
          data={agora}
          tipoInicial="DIARIO"
          noCredito
          aoFechar={() => setComprando(false)}
        />
      )}

      {aberta && (
        <FolhaDeLancamento
          data={aberta.data}
          lancamento={aberta}
          aoFechar={() => setAberta(null)}
        />
      )}
    </div>
  );
}

/** A barra do limite: quanto já está comprometido e quanto ainda está livre. */
function LimiteDoCartao({
  limiteCents,
  usadoCents,
}: {
  limiteCents: number;
  usadoCents: number;
}) {
  const pct = Math.max(
    0,
    Math.min(100, Math.round((usadoCents / limiteCents) * 100)),
  );
  const livre = limiteCents - usadoCents;
  return (
    <div className="mt-4">
      <div
        className="h-2 w-full overflow-hidden rounded-full"
        style={{
          background: "color-mix(in srgb, var(--heroi-fosco) 35%, transparent)",
        }}
        role="img"
        aria-label={`${pct}% do limite usado`}
      >
        <div
          className={`h-full rounded-full ${pct >= 100 ? "bg-atencao" : "bg-heroi-tinta"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1.5 text-[0.8125rem] text-heroi-fosco">
        {pct}% do limite usado ·{" "}
        <b className={livre < 0 ? "text-atencao" : "text-heroi-tinta"}>
          {comCifrao(livre)}
        </b>{" "}
        livre
      </p>
    </div>
  );
}

function FaturaFechada({
  fatura,
  aoAbrir,
}: {
  fatura: Fatura;
  aoAbrir: (l: Lancamento) => void;
}) {
  const estado = useEstado();
  const [pagando, setPagando] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  const categorias = categoriasDe(estado);
  const maiorGasto = nomeDoMaiorGasto(fatura, (id) =>
    nomeDaCategoria(categorias, id),
  );
  return (
    <section className="mt-4">
      <Subtitulo className="mb-2">Fechada, esperando o pagamento</Subtitulo>
      <Cartao className="px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[0.9062rem]">
            Vence em <b>{curta(fatura.vencimento)}</b>
            <Selo tom="quieto">{quantasCompras(fatura.compras.length)}</Selo>
          </span>
          <Dinheiro cents={fatura.totalCents} papel="saida" tamanho="grande" />
        </div>
        <p className="mt-1.5 text-[0.8125rem] leading-snug text-fosco">
          {maiorGasto ? `Maior parte em ${maiorGasto}. ` : ""}
          Ao pagar, {comCifrao(fatura.totalCents)} saem da conta.
        </p>
        <div className="mt-3 space-y-2">
          <Botao
            tipo="primario"
            onClick={() => loja.pagarFatura(fatura, hoje())}
            className="w-full"
          >
            Paguei a fatura
          </Botao>
          <Botao onClick={() => setPagando(true)} className="w-full">
            Outro dia ou valor, ou já lancei
          </Botao>
          <Botao onClick={() => setConferindo(true)} className="w-full">
            Conferir com o banco
          </Botao>
        </div>
      </Cartao>
      <ListaDeCompras
        titulo="Compras desta fatura"
        fatura={fatura}
        aoAbrir={aoAbrir}
      />
      {pagando && (
        <PagarFatura fatura={fatura} aoFechar={() => setPagando(false)} />
      )}
      {conferindo && (
        <ConferirComOBanco
          fatura={fatura}
          aoFechar={() => setConferindo(false)}
        />
      )}
    </section>
  );
}

const quantasCompras = (n: number) => (n === 1 ? "1 compra" : `${n} compras`);

function nomeDoMaiorGasto(
  f: Fatura,
  nome: (id: string) => string,
): string | null {
  const soma = new Map<string, number>();
  for (const c of f.compras) {
    if (!c.categoria) continue;
    soma.set(c.categoria, (soma.get(c.categoria) ?? 0) + c.valorCents);
  }
  const [melhor] = [...soma.entries()].sort((a, b) => b[1] - a[1]);
  return melhor ? nome(melhor[0]) : null;
}

function ListaDeCompras({
  titulo,
  fatura,
  aoAbrir,
}: {
  titulo: string;
  fatura: Fatura;
  aoAbrir: (l: Lancamento) => void;
}) {
  return (
    <section className="mt-6">
      <Subtitulo className="mb-2">{titulo}</Subtitulo>
      <Cartao className="px-4 py-1">
        {fatura.compras.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => aoAbrir(c)}
            className="flex w-full items-baseline justify-between gap-3 border-b border-linha py-2.5 text-left last:border-b-0"
          >
            <span className="min-w-0 truncate text-[0.9062rem]">
              {c.nota || "Compra no crédito"}
              <span className="ml-2 text-[0.7812rem] text-fosco">
                {curta(c.data)}
              </span>
            </span>
            <Dinheiro cents={c.valorCents} papel="diario" />
          </button>
        ))}
      </Cartao>
    </section>
  );
}

function CadastroDoCartao({
  inicial,
  aoSalvar,
  aoCancelar,
}: {
  inicial: {
    fechaDia: number;
    venceDia: number;
    limiteCents?: number;
    debitoAutomatico?: boolean;
  } | null;
  aoSalvar: () => void;
  aoCancelar?: () => void;
}) {
  const [fecha, setFecha] = useState(String(inicial?.fechaDia ?? ""));
  const [vence, setVence] = useState(String(inicial?.venceDia ?? ""));
  const [limite, setLimite] = useState(
    inicial?.limiteCents ? paraOTeclado(inicial.limiteCents) : "",
  );
  const limiteCents = limite.trim() ? paraCentavos(limite) : null;
  const [debito, setDebito] = useState(!!inicial?.debitoAutomatico);
  const limiteOk =
    limite.trim() === "" || (limiteCents !== null && limiteCents > 0);
  const f = Number(fecha);
  const v = Number(vence);
  const ok =
    Number.isInteger(f) &&
    f >= 1 &&
    f <= 31 &&
    Number.isInteger(v) &&
    v >= 1 &&
    v <= 31;

  return (
    <div className="mt-4">
      <p className="text-[0.9375rem] leading-relaxed text-grafite">
        Para separar o que você compra no crédito, o app precisa saber em que
        dia a fatura <b>fecha</b> e em que dia <b>vence</b>. Os dois aparecem no
        app do banco, na tela da fatura.
      </p>
      <Cartao className="mt-4 space-y-3 px-4 py-4">
        <label className="block">
          <span className="text-[0.8125rem] text-fosco">Fecha no dia</span>
          <input
            inputMode="numeric"
            value={fecha}
            onChange={(e) =>
              setFecha(e.target.value.replace(/\D/g, "").slice(0, 2))
            }
            placeholder="25"
            className="tabular mt-1 w-full rounded-folha border border-regua bg-cartao px-3 py-3 text-[1.0625rem] outline-none focus:border-saldo"
          />
        </label>
        <label className="block">
          <span className="text-[0.8125rem] text-fosco">Vence no dia</span>
          <input
            inputMode="numeric"
            value={vence}
            onChange={(e) =>
              setVence(e.target.value.replace(/\D/g, "").slice(0, 2))
            }
            placeholder="5"
            className="tabular mt-1 w-full rounded-folha border border-regua bg-cartao px-3 py-3 text-[1.0625rem] outline-none focus:border-saldo"
          />
        </label>
        <label className="block">
          <span className="text-[0.8125rem] text-fosco">
            Limite do cartão (opcional)
          </span>
          <CampoDeValor valor={limite} aoMudar={setLimite} />
        </label>
        <label className="flex min-h-[44px] items-start gap-2 text-[0.875rem] leading-snug text-grafite">
          <input
            type="checkbox"
            checked={debito}
            onChange={(e) => setDebito(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          Débito automático: o banco paga a fatura sozinho no vencimento, e o
          app a dá por paga nesse dia, sem perguntar.
        </label>
        <p className="text-[0.7812rem] leading-snug text-fosco">
          Compra feita no dia do fechamento já entra na fatura seguinte, como no
          Nubank.
        </p>
        {!ok && (fecha !== "" || vence !== "") && (
          <p className="text-[0.7812rem] leading-snug text-atencao">
            Use um dia de 1 a 31 nos dois.
          </p>
        )}
        <div className="flex gap-2">
          <Botao
            tipo="primario"
            disabled={!ok || !limiteOk}
            onClick={() => {
              if (!ok || !limiteOk) return;
              loja.definirAjuste(
                CHAVE_DO_CARTAO,
                escreverCartao({
                  fechaDia: f,
                  venceDia: v,
                  ...(limiteCents ? { limiteCents: aoReal(limiteCents) } : {}),
                  ...(debito ? { debitoAutomatico: true } : {}),
                }),
              );
              aoSalvar();
            }}
            className="flex-1"
          >
            Salvar
          </Botao>
          {aoCancelar && <Botao onClick={aoCancelar}>Cancelar</Botao>}
        </div>
      </Cartao>
    </div>
  );
}
