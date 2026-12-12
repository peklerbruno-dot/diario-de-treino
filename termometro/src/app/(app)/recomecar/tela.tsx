"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Botao,
  Cartao,
  CampoDeValor,
  Sobrescrito,
  Titulo,
} from "@/componentes/pecas";
import { useEstado } from "@/componentes/usar-loja";
import { hoje } from "@/lib/datas";
import { paraCentavos } from "@/lib/dinheiro";
import { CHAVE_DO_CARTAO, lerCartao } from "@/lib/fatura";
import {
  categoriasDe,
  fixosVivos,
  lancamentosVivos,
  loja,
  rateioApto,
  saldosIniciaisDigitados,
} from "@/lib/loja";
import { montarRelatorio } from "@/lib/relatorio";
import { gerarPdfDoRelatorio } from "@/lib/relatorio-pdf";

/**
 * Recomeçar do zero, sem perder o que foi.
 *
 * Primeiro o app entrega o que sabe — um PDF para ler e um backup em JSON para
 * restaurar —, e só depois deixa apagar. A ordem é a trava: o botão de apagar
 * fica desligado até os dois arquivos terem sido gerados e a pessoa confirmar
 * que os guardou. Depois do apagão, o app volta a contar do saldo e da fatura
 * que a pessoa informa, para começar igual ao banco.
 */
export function TelaDeRecomecar() {
  const estado = useEstado();
  const temCartao = !!lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);

  const [pdf, setPdf] = useState<"nao" | "gerando" | "ok" | "erro">("nao");
  const [backup, setBackup] = useState(false);
  const [guardei, setGuardei] = useState(false);
  const [saldo, setSaldo] = useState("");
  const [fatura, setFatura] = useState("");
  const [entendi, setEntendi] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [feito, setFeito] = useState(false);

  const saldoCents = paraCentavos(saldo);
  const faturaCents = fatura.trim() ? paraCentavos(fatura) : 0;
  const pronto =
    pdf === "ok" &&
    backup &&
    guardei &&
    saldoCents !== null &&
    faturaCents !== null &&
    entendi &&
    !apagando;

  async function baixarPdf() {
    setPdf("gerando");
    try {
      const relatorio = montarRelatorio({
        lancamentos: lancamentosVivos(estado),
        fixos: fixosVivos(estado),
        ajustes: estado.ajustes,
        categorias: categoriasDe(estado),
        saldosIniciais: saldosIniciaisDigitados(estado),
        rateioAptoPercent: rateioApto(estado),
        usuarioId: estado.usuario?.id ?? "dono",
        hoje: hoje(),
      });
      const buffer = await gerarPdfDoRelatorio(relatorio, categoriasDe(estado));
      await entregar(
        new Blob([buffer], { type: "application/pdf" }),
        `financas-do-bp-relatorio-${hoje()}.pdf`,
      );
      setPdf("ok");
    } catch {
      setPdf("erro");
    }
  }

  async function baixarBackup() {
    const conteudo = JSON.stringify(
      {
        gerado: new Date().toISOString(),
        lancamentos: Object.values(estado.lancamentos),
        fixos: Object.values(estado.fixos),
        ajustes: estado.ajustes,
      },
      null,
      2,
    );
    await entregar(
      new Blob([conteudo], { type: "application/json" }),
      `financas-do-bp-backup-${hoje()}.json`,
    );
    setBackup(true);
  }

  async function recomecar() {
    if (!pronto || saldoCents === null || faturaCents === null) return;
    setApagando(true);
    await loja.recomecar({ saldoCents, faturaCents });
    setApagando(false);
    setFeito(true);
  }

  if (!estado.carregado) return null;

  if (feito) {
    return (
      <div>
        <Sobrescrito>Recomeçar</Sobrescrito>
        <Titulo className="mt-0.5">Pronto</Titulo>
        <Cartao className="mt-4 px-4 py-4">
          <p className="text-[0.9375rem] leading-relaxed text-grafite">
            Os lançamentos e fixos foram apagados e o app recomeçou do saldo que
            você informou
            {faturaCents
              ? ", com a fatura atual do cartão como ponto de partida"
              : ""}
            . O PDF e o backup ficaram com você.
          </p>
          <Link
            href="/mes"
            className="mt-3 inline-block text-[0.9375rem] underline"
          >
            Ir para o Mês
          </Link>
        </Cartao>
      </div>
    );
  }

  return (
    <div className="pb-4">
      <Sobrescrito>Ajustes</Sobrescrito>
      <Titulo className="mt-0.5">Recomeçar do zero</Titulo>
      <p className="mt-2 text-[0.9062rem] leading-relaxed text-grafite">
        Primeiro o app guarda o que tem num PDF e num backup. Depois apaga tudo
        e recomeça do saldo e da fatura que você informar.
      </p>

      <Cartao className="mt-4 px-4 py-4">
        <Sobrescrito>1. Guardar o que existe</Sobrescrito>
        <p className="mt-1 text-[0.8438rem] leading-snug text-fosco">
          O PDF traz o resumo dos meses, os gastos por categoria, as faturas, os
          fixos e todos os lançamentos. O backup (JSON) é o que o app restaura
          em Ajustes → Importar planilha. Escolha “Salvar em Arquivos” quando o
          iPhone perguntar.
        </p>
        <div className="mt-3 space-y-2">
          <Botao
            tipo="primario"
            onClick={baixarPdf}
            disabled={pdf === "gerando"}
            className="w-full"
          >
            {pdf === "gerando"
              ? "Gerando o PDF…"
              : pdf === "ok"
                ? "PDF gerado — baixar de novo"
                : "Baixar o relatório em PDF"}
          </Botao>
          {pdf === "erro" && (
            <p className="text-[0.8125rem] text-atencao">
              Não consegui gerar o PDF. Tente de novo.
            </p>
          )}
          <Botao onClick={baixarBackup} className="w-full">
            {backup
              ? "Backup gerado — baixar de novo"
              : "Baixar o backup (JSON)"}
          </Botao>
        </div>
        <label className="mt-3 flex min-h-[44px] items-start gap-2 text-[0.875rem] leading-snug text-grafite">
          <input
            type="checkbox"
            checked={guardei}
            disabled={!(pdf === "ok" && backup)}
            onChange={(e) => setGuardei(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          Conferi que os dois arquivos estão salvos no meu aparelho.
        </label>
      </Cartao>

      <Cartao className="mt-3 px-4 py-4">
        <Sobrescrito>2. Com quanto recomeçar</Sobrescrito>
        <label className="mt-2 block">
          <span className="text-[0.875rem] text-grafite">
            Quanto tem na conta hoje?
          </span>
          <CampoDeValor valor={saldo} aoMudar={setSaldo} />
        </label>
        {temCartao ? (
          <label className="mt-3 block">
            <span className="text-[0.875rem] text-grafite">
              Fatura atual do cartão, como o banco mostra (opcional)
            </span>
            <CampoDeValor valor={fatura} aoMudar={setFatura} />
          </label>
        ) : (
          <p className="mt-2 text-[0.8125rem] text-fosco">
            O cartão não está cadastrado: a fatura começa em zero. Dá para
            cadastrar depois, na aba Crédito.
          </p>
        )}
      </Cartao>

      <Cartao className="mt-3 px-4 py-4">
        <Sobrescrito>3. Apagar e recomeçar</Sobrescrito>
        <p className="mt-1 text-[0.8438rem] leading-snug text-fosco">
          Apaga todos os lançamentos e fixos, aqui e no servidor. O cartão, as
          categorias e os padrões continuam.
        </p>
        <label className="mt-3 flex min-h-[44px] items-start gap-2 text-[0.875rem] leading-snug text-grafite">
          <input
            type="checkbox"
            checked={entendi}
            onChange={(e) => setEntendi(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          Entendo que isso não tem volta, a não ser pelo backup.
        </label>
        <Botao
          tipo="perigo"
          onClick={recomecar}
          disabled={!pronto}
          className="mt-3 w-full"
        >
          {apagando ? "Apagando…" : "Apagar tudo e recomeçar"}
        </Botao>
        {!pronto && (
          <p className="mt-2 text-[0.7812rem] leading-snug text-fosco">
            O botão libera quando os dois arquivos forem gerados e confirmados,
            o saldo estiver preenchido e a confirmação marcada.
          </p>
        )}
      </Cartao>
    </div>
  );
}

/**
 * Entrega um arquivo: pela folha de compartilhar do iPhone (que oferece
 * "Salvar em Arquivos"), e por download comum onde ela não existe.
 */
async function entregar(blob: Blob, nome: string): Promise<void> {
  const arquivo = new File([blob], nome, { type: blob.type });
  const nav = navigator as Navigator & {
    canShare?: (d: { files: File[] }) => boolean;
  };
  if (nav.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return;
    } catch (erro) {
      // Cancelar a folha é uma resposta, não um erro: a pessoa tenta de novo.
      if (erro instanceof Error && erro.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
