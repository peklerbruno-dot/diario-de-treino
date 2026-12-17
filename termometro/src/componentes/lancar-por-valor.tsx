"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { emReais, comCifrao } from "@/lib/dinheiro";
import { categoriaPelaNota } from "@/lib/busca";
import { categoriasDoTipo } from "@/lib/categorias";
import {
  categoriasDe,
  comprasNascemNoCredito,
  lancamentosVivos,
  loja,
} from "@/lib/loja";
import {
  CHAVE_DOS_VALORES,
  categoriasPorUso,
  lerPreferencias,
  valoresRapidos,
} from "@/lib/valores-rapidos";
import { FolhaDeLancamento } from "./folha-de-lancamento";
import { Botao, CampoDeTexto, Folha, Sobrescrito, Subtitulo } from "./pecas";
import { useEstado } from "./usar-loja";

/**
 * "Gastei R$ 15" em dois toques: o valor, e a categoria.
 *
 * Uma grade de valores em vez de uma lista de coisas: quem sai do caixa sabe
 * quanto pagou antes de pensar em como chamar o gasto. O toque no valor abre
 * uma confirmação curta; tocar numa categoria ali JÁ LANÇA — o segundo toque é
 * a escolha, não um "Salvar" a mais. Quem quiser escreve uma observação antes;
 * quem não quiser categoria tem "Lançar sem categoria"; e fechar cancela.
 *
 * Os valores vêm de `valoresRapidos`: os que você usa, em destaque, e
 * redondos tapando os buracos. O último botão, "Outro", abre o teclado.
 */
export function LancarPorValor({ data }: { data: string }) {
  const estado = useEstado();
  const preferencias = estado.ajustes[CHAVE_DOS_VALORES]?.valor;
  const valores = useMemo(
    () =>
      valoresRapidos(
        lancamentosVivos(estado),
        data,
        lerPreferencias(preferencias),
      ),
    // Só os lançamentos e as preferências importam; a sincronização mexendo
    // no resto do estado não precisa recalcular a grade.
    [estado.lancamentos, preferencias, data],
  );

  // O valor tocado, esperando a categoria. Nulo é a confirmação fechada.
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const [outroValor, setOutroValor] = useState(false);
  // O ✓ que confirma, no próprio botão, que o lançamento entrou.
  const [tocado, setTocado] = useState<number | null>(null);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);

  function lancou(valorCents: number) {
    setEscolhido(null);
    setTocado(valorCents);
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = setTimeout(() => setTocado(null), 900);
  }

  const temSeus = valores.botoes.some((b) => b.seu);
  // Três fileiras de quatro (onze valores e o "Outro"), e o resto atrás de
  // "Ver todos": com 28 botões a grade empurrava tudo para baixo. Os que você
  // usa ficam sempre à vista; os redondos completam.
  const [todos, setTodos] = useState(false);
  const CABEM = 11;
  const visiveis = todos
    ? valores.botoes
    : [
        ...valores.botoes.filter((b) => b.seu),
        ...valores.botoes.filter((b) => !b.seu),
      ]
        .slice(0, CABEM)
        .sort((a, b) => a.valorCents - b.valorCents);
  const escondidos = valores.botoes.length - visiveis.length;

  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between gap-3">
        <Subtitulo>Gastei</Subtitulo>
        <span className="text-[0.7812rem] text-fosco">
          toque no valor, depois na categoria
        </span>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-5">
        {visiveis.map(({ valorCents: v, seu }) => {
          const acabou = tocado === v;
          return (
            <button
              key={v}
              type="button"
              onClick={() => setEscolhido(v)}
              aria-label={`Gastei ${comCifrao(v)}`}
              className={`flex min-h-[50px] touch-manipulation items-center justify-center rounded-folha shadow-baixa transition-transform active:scale-95 ${
                acabou
                  ? "bg-heroi text-heroi-tinta"
                  : seu
                    ? "bg-cartao text-tinta ring-1 ring-regua"
                    : "bg-cartao text-grafite"
              }`}
            >
              {acabou ? (
                <span className="text-[1rem] font-semibold">✓</span>
              ) : (
                <span className="flex items-baseline gap-1">
                  <span className="text-[0.6875rem] text-fosco">R$</span>
                  <span
                    className={`tabular text-[1.0625rem] ${seu ? "font-bold" : "font-medium"}`}
                  >
                    {emReais(v)}
                  </span>
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setOutroValor(true)}
          className="flex min-h-[50px] touch-manipulation items-center justify-center rounded-folha bg-papel text-[0.9375rem] text-tinta ring-1 ring-regua active:scale-95"
        >
          Outro
        </button>
      </div>

      {(escondidos > 0 || todos) && (
        <button
          type="button"
          onClick={() => setTodos((t) => !t)}
          className="mt-1 inline-flex min-h-[44px] items-center text-[0.875rem] text-grafite underline"
        >
          {todos
            ? "Mostrar menos"
            : `Ver todos os valores (mais ${escondidos})`}
        </button>
      )}

      <p className="mt-1 text-[0.7812rem] leading-snug text-fosco">
        {temSeus
          ? "Em destaque, os valores que você mais usa; os outros tapam os buracos. "
          : "Conforme você usa, os seus valores de sempre aparecem aqui. "}
        <Link href="/ajustes#botoes-do-gastei" className="underline">
          Escolher os botões
        </Link>
      </p>

      {escolhido !== null && (
        <ConfirmarValor
          valorCents={escolhido}
          data={data}
          aoLancar={() => lancou(escolhido)}
          aoFechar={() => setEscolhido(null)}
        />
      )}

      {outroValor && (
        <FolhaDeLancamento
          data={data}
          tipoInicial="DIARIO"
          aoFechar={() => setOutroValor(false)}
        />
      )}
    </section>
  );
}

/**
 * A confirmação de um valor: categoria num toque, observação se quiser.
 *
 * As categorias do Diário vêm na ordem em que você mais usa, e a que a
 * observação sugere (a mesma nota já levou essa categoria antes) ganha um
 * contorno — sugestão, nunca escolha automática. Os botões vêm antes do campo
 * de texto de propósito: no iPhone o teclado sobe por cima da metade de baixo
 * da tela, e o que precisa continuar à vista enquanto se digita são eles.
 */
function ConfirmarValor({
  valorCents,
  data,
  aoLancar,
  aoFechar,
}: {
  valorCents: number;
  data: string;
  aoLancar: () => void;
  aoFechar: () => void;
}) {
  const estado = useEstado();
  const [nota, setNota] = useState("");
  // Nasce como está em Ajustes (com o cartão cadastrado, no crédito); o toque
  // aqui vale só para este gasto.
  const [credito, setCredito] = useState(() => comprasNascemNoCredito(estado));
  const jaLancou = useRef(false);

  const vivos = lancamentosVivos(estado);
  const categorias = categoriasPorUso(
    categoriasDoTipo(categoriasDe(estado), "DIARIO"),
    vivos,
    data,
  );
  const sugerida = nota.trim() ? categoriaPelaNota(vivos, nota) : null;

  function lancar(categoria: string | null) {
    // Um toque duplo na categoria é um lançamento, não dois.
    if (jaLancou.current) return;
    jaLancou.current = true;
    loja.lancarRapido(valorCents, data, { categoria, nota, credito });
    aoLancar();
  }

  return (
    <Folha titulo={`Gastei ${comCifrao(valorCents)}`} aoFechar={aoFechar}>
      <div className="mb-3 flex gap-2" role="group" aria-label="Como pagou">
        {([false, true] as const).map((c) => (
          <button
            key={String(c)}
            type="button"
            aria-pressed={credito === c}
            onClick={() => setCredito(c)}
            className={`min-h-[40px] flex-1 rounded-full text-[0.9062rem] shadow-baixa ${
              credito === c
                ? "bg-heroi font-semibold text-heroi-tinta"
                : "bg-cartao text-tinta"
            }`}
          >
            {c ? "No crédito" : "Débito / Pix"}
          </button>
        ))}
      </div>
      <Sobrescrito>No quê? Um toque já lança</Sobrescrito>
      <div className="mt-2 flex flex-wrap gap-2">
        {categorias.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => lancar(c.id)}
            className={`min-h-[44px] touch-manipulation rounded-full bg-cartao px-4 text-[0.9375rem] text-tinta shadow-baixa active:scale-95 ${
              sugerida === c.id ? "ring-2 ring-saldo" : ""
            }`}
          >
            {c.nome}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <CampoDeTexto
          valor={nota}
          aoMudar={setNota}
          placeholder="Observação (opcional)"
          maxLength={500}
        />
      </div>

      <div className="mt-3 flex gap-2">
        <Botao onClick={() => lancar(null)} className="flex-1">
          Lançar sem categoria
        </Botao>
      </div>
      <p className="mt-2 text-[0.7812rem] text-fosco">
        Entra no Diário de hoje. Fechar esta janela cancela.
      </p>
    </Folha>
  );
}
