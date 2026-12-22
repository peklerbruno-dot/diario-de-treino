"use client";

import { useMemo, useRef, useState } from "react";
import type { PartidaDoAtalho } from "@/lib/atalhos";
import { avaliar } from "@/lib/calculadora";
import { categoriaPelaNota } from "@/lib/busca";
import { categoriasDoTipo, idDoNome, nomeDaCategoria } from "@/lib/categorias";
import {
  comCifrao,
  dividirEmParcelas,
  emReais,
  paraOTeclado,
} from "@/lib/dinheiro";
import {
  CHAVE_DOS_ATALHOS,
  partidaDoAtalho,
  type AtalhoFixo,
} from "@/lib/atalhos";
import {
  CHAVE_DOS_VALORES,
  lerPreferencias,
  valoresRapidos,
} from "@/lib/valores-rapidos";
import { CHAVE_DO_CARTAO, lerCartao } from "@/lib/fatura";
import { curta, dataExiste, hoje, mesesDepois, porExtenso } from "@/lib/datas";
import {
  atalhosDe,
  categoriasDe,
  guardarCategorias,
  comprasNascemNoCredito,
  lancamentosVivos,
  loja,
} from "@/lib/loja";
import {
  EXPLICACAO_DO_TIPO,
  NOME_DO_TIPO,
  TIPOS,
  type Lancamento,
  type Tipo,
} from "@/lib/tipos";
import { Botao, CampoDeTexto, Folha, Sobrescrito } from "./pecas";
import { useEstado } from "./usar-loja";
import { Teclado } from "./teclado";

/**
 * Lançar tem duas etapas. Na primeira, a coluna e o valor — e já dá para
 * lançar, para quem só quer registrar os 38 reais do almoço antes de guardar o
 * celular. A segunda (categoria, nota, dia, parcelas, marcações) é opcional.
 * Uma etapa por vez, em vez de uma tela comprida que rola.
 */
export function FolhaDeLancamento({
  data,
  lancamento,
  tipoInicial = "DIARIO",
  partida,
  noCredito,
  aoFechar,
}: {
  data: string;
  lancamento?: Lancamento;
  tipoInicial?: Tipo;
  /**
   * O que um atalho de lançamento rápido já deixou preenchido. Vence
   * `tipoInicial`, porque o atalho diz a coluna junto com o resto.
   */
  partida?: PartidaDoAtalho;
  /** Força o "No crédito" ligado (a tela do Crédito); sem isso vale o padrão de Ajustes. */
  noCredito?: boolean;
  aoFechar: () => void;
}) {
  const editando = !!lancamento;
  const estado = useEstado();
  // Com o cartão cadastrado, a coluna do dia a dia é o Crédito: compra nova ali
  // é sempre no cartão (o débito e o Pix vão em Débito/Pix). Só um lançamento
  // antigo, de diário no débito, continua mostrando a escolha.
  const temCartao = !!lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor);
  const creditoFixo = temCartao && (!lancamento || !!lancamento.credito);
  // Primeiro o valor; os detalhes (categoria, nota, dia, parcelas) vêm numa
  // segunda etapa, que dá para pular. Quem edita já começa nos detalhes.
  const [etapa, setEtapa] = useState<"valor" | "detalhes">(
    editando ? "detalhes" : "valor",
  );

  const [tipo, setTipo] = useState<Tipo>(
    lancamento?.tipo ?? partida?.tipo ?? tipoInicial,
  );
  const [valor, setValor] = useState(() =>
    paraOTeclado(lancamento?.valorCents ?? partida?.valorCents),
  );
  const [quando, setQuando] = useState(lancamento?.data ?? data);
  const [nota, setNota] = useState(lancamento?.nota ?? partida?.nota ?? "");
  const [categoria, setCategoria] = useState<string | null>(
    lancamento?.categoria ?? partida?.categoria ?? null,
  );
  const [marcado, setMarcado] = useState({
    rendaPropria: !!lancamento?.rendaPropria,
    investimento: !!lancamento?.investimento,
    apartamento: !!lancamento?.apartamento,
    credito: lancamento
      ? !!lancamento.credito
      : (noCredito ?? comprasNascemNoCredito(estado)),
  });
  const [erro, setErro] = useState<string | null>(null);
  // Uma categoria nova sem sair do lançamento: nasce nesta coluna e já vem
  // escolhida.
  const [novaCategoria, setNovaCategoria] = useState<string | null>(null);
  // Os valores de sempre (os antigos botões do "Gastei") e os atalhos com nome:
  // um toque preenche, e o "Lançar" continua sendo o que grava.
  const preferencias = estado.ajustes[CHAVE_DOS_VALORES]?.valor;
  const rapidos = useMemo(() => {
    if (editando) return [];
    const b = valoresRapidos(
      lancamentosVivos(estado),
      data,
      lerPreferencias(preferencias),
    ).botoes;
    return [...b.filter((x) => x.seu), ...b.filter((x) => !x.seu)]
      .slice(0, 12)
      .map((x) => x.valorCents)
      .sort((a, b) => a - b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.lancamentos, preferencias, data, editando]);
  const atalhos =
    !editando && estado.ajustes[CHAVE_DOS_ATALHOS] !== undefined
      ? atalhosDe(estado)
      : [];
  function usarAtalho(a: AtalhoFixo) {
    const p = partidaDoAtalho(a);
    setTipo(p.tipo);
    if (p.valorCents) setValor(paraOTeclado(p.valorCents));
    setNota(p.nota);
    setCategoria(p.categoria);
  }
  // Editar um previsto NÃO o confirma: mexer na nota da fatura não é dizer que
  // ela foi paga. Confirmar é este chip, ou o "Aconteceu" da folha do dia.
  const [aconteceu, setAconteceu] = useState(false);
  // Dois toques rápidos no mesmo botão são um lançamento só, não dois.
  const jaSalvou = useRef(false);

  // Em quantas vezes (só saída nova): 1 é à vista; 10 grava dez lançamentos,
  // um por mês, os futuros como previstos — dívida assumida é previsão.
  const [vezes, setVezes] = useState(1);
  // Parcela quem gasta uma saída ou uma compra no crédito (cada parcela cai na
  // fatura do seu mês). No débito, à vista, não há o que parcelar.
  const noCartao = tipo === "DIARIO" && (creditoFixo || marcado.credito);
  const parcelavel = !editando && (tipo === "SAIDA" || noCartao);
  const parcelar = parcelavel && vezes > 1;

  const conta = avaliar(valor);
  const dataOk = dataExiste(quando);
  const categorias = categoriasDe(estado);
  // Com o cartão, o Débito/Pix também recebe o gasto do dia a dia (o almoço
  // pago no Pix): as categorias dele aparecem junto.
  const daColuna =
    temCartao && tipo === "SAIDA"
      ? [
          ...categoriasDoTipo(categorias, "SAIDA"),
          ...categoriasDoTipo(categorias, "DIARIO").filter(
            (c) => !c.tipos.includes("SAIDA"),
          ),
        ]
      : categoriasDoTipo(categorias, tipo);
  // Trocar de coluna troca a lista, e a categoria escolhida pode não existir na
  // nova: "fatura" não é gasto do dia a dia. Em vez de guardar uma escolha
  // impossível, ela é esquecida — e o que fica na tela é o que vai ser salvo.
  const escolhida = daColuna.some((c) => c.id === categoria) ? categoria : null;
  // As categorias "Investimento" e "Apartamento" já dizem o que as marcações
  // abaixo dizem: escolher a categoria liga a marcação, sem pedir duas vezes.
  const comInvestimento =
    tipo === "SAIDA" && (marcado.investimento || escolhida === "investimento");
  const comApartamento =
    tipo === "SAIDA" && (marcado.apartamento || escolhida === "apartamento");

  // A memória do hábito: "ifood" foi Comida quarenta vezes, a tela oferece a
  // quadragésima primeira. Oferece — quem escolhe é o dedo.
  const idSugerido =
    !escolhida && !editando && nota.trim()
      ? categoriaPelaNota(lancamentosVivos(estado), nota)
      : null;
  const sugestao =
    idSugerido && daColuna.some((c) => c.id === idSugerido) ? idSugerido : null;

  function salvar() {
    if (jaSalvou.current) return;
    if (!conta) {
      setErro("Digite um valor.");
      return;
    }
    if (parcelar && conta.parcelas.length > 1) {
      setErro(
        "Parcelado não combina com soma de valores: digite só o valor total da compra.",
      );
      return;
    }
    if (!dataExiste(quando)) {
      // O campo de data deixa apagar o dia; salvar assim gravaria um
      // lançamento com data vazia — dinheiro que some de todas as telas.
      setErro("Escolha um dia.");
      return;
    }
    // Apagado em outro aparelho enquanto esta folha estava aberta: salvar
    // agora traria a linha de volta sem ninguém pedir.
    if (editando && loja.instantaneo().lancamentos[lancamento.id]?.apagadoEm) {
      setErro(
        "Este lançamento foi apagado (talvez em outro aparelho). Feche e lance de novo, se ainda quiser.",
      );
      return;
    }
    jaSalvou.current = true;

    const comum = {
      data: quando,
      tipo,
      nota: nota.trim() || null,
      categoria: escolhida,
      previsto: editando ? !!lancamento.previsto && !aconteceu : false,
      rendaPropria: tipo === "ENTRADA" && marcado.rendaPropria,
      investimento: comInvestimento,
      apartamento: comApartamento,
      credito: noCartao,
      fixoId: lancamento?.fixoId ?? null,
    };

    if (editando) {
      loja.salvarLancamento({
        ...comum,
        id: lancamento.id,
        valorCents: conta.totalCents,
      });
    } else if (parcelar) {
      // Parcelado: o valor digitado é o TOTAL da compra, dividido em parcelas
      // de reais inteiros que somam exatamente o total. Um lançamento por
      // mês, no mesmo dia; na saída os futuros nascem previstos, porque
      // dívida assumida é previsão.
      const base = comum.nota ?? "Parcela";
      const valores = dividirEmParcelas(conta.totalCents, vezes);
      for (let k = 0; k < vezes; k++) {
        loja.salvarLancamento(
          {
            ...comum,
            data: mesesDepois(quando, k),
            nota: `${base} (${k + 1}/${vezes})`,
            // Na saída, as futuras são previsão. No crédito a compra já foi feita:
            // cada parcela é real e entra na fatura do seu mês.
            previsto: tipo === "SAIDA" && k > 0,
            valorCents: valores[k],
          },
          // Uma parcela é uma dívida nova, e não a confirmação de um fixo.
          { conciliar: false },
        );
      }
    } else {
      // "195+15+83" eram três gastos, e viram três lançamentos.
      for (const parcela of conta.parcelas) {
        loja.salvarLancamento({ ...comum, valorCents: parcela });
      }
    }
    aoFechar();
  }

  const nomeDoTipo = (t: Tipo) =>
    t === "DIARIO" && temCartao ? "Crédito" : NOME_DO_TIPO[t];
  const explicacao =
    tipo === "DIARIO" && creditoFixo
      ? "Vai para a fatura; não mexe no saldo de agora."
      : EXPLICACAO_DO_TIPO[tipo];
  const textoDoBotao = editando
    ? "Salvar"
    : dataOk
      ? `Lançar ${nomeDoTipo(tipo).replace(/^./, (c) => c.toLowerCase())} em ${curta(quando)}`
      : "Escolha um dia";

  const rodape =
    etapa === "valor" ? (
      <div className="flex gap-2">
        {/* Numa linha só, até no iPhone SE: o botão em duas linhas ficava
            alto e desalinhado do "Detalhes". */}
        <Botao
          tipo="primario"
          onClick={salvar}
          className="flex-1 whitespace-nowrap max-[400px]:!px-3 max-[400px]:!text-[0.9375rem]"
        >
          {textoDoBotao}
        </Botao>
        <Botao
          onClick={() => setEtapa("detalhes")}
          className="whitespace-nowrap max-[400px]:!px-3 max-[400px]:!text-[0.9375rem]"
        >
          Detalhes →
        </Botao>
      </div>
    ) : (
      <div className="flex gap-2">
        <Botao onClick={() => setEtapa("valor")}>Mudar valor</Botao>
        <Botao tipo="primario" onClick={salvar} className="flex-1">
          {textoDoBotao}
        </Botao>
        {editando && (
          <Botao
            tipo="perigo"
            onClick={() => {
              loja.apagarLancamento(lancamento.id);
              aoFechar();
            }}
          >
            Apagar
          </Botao>
        )}
      </div>
    );

  return (
    <Folha
      titulo={editando ? "Editar lançamento" : "Novo lançamento"}
      aoFechar={aoFechar}
      // O botão fica fora da rolagem: assim não cobre o teclado nem os chips.
      rodape={rodape}
    >
      {etapa === "valor" ? (
        <div className="space-y-3 [@media(max-height:700px)]:space-y-2">
          <div className="flex gap-2">
            {TIPOS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                aria-pressed={tipo === t}
                className={`min-h-[44px] flex-1 whitespace-nowrap rounded-folha px-1 text-[0.9375rem] shadow-baixa ${
                  tipo === t
                    ? "bg-heroi font-semibold text-heroi-tinta"
                    : "bg-cartao text-tinta"
                }`}
              >
                {nomeDoTipo(t)}
              </button>
            ))}
          </div>
          <p className="!mt-2 text-[0.7812rem] leading-snug text-fosco [@media(max-height:700px)]:hidden">
            {explicacao}
          </p>

          {atalhos.length > 0 && (
            <div
              className="fileira relative -mx-4 flex gap-2 px-4"
              role="group"
              aria-label="Atalhos"
            >
              {atalhos.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => usarAtalho(a)}
                  className="min-h-[40px] shrink-0 whitespace-nowrap rounded-full bg-cartao px-4 text-[0.9062rem] text-tinta shadow-baixa"
                >
                  {a.titulo}
                </button>
              ))}
            </div>
          )}
          {tipo !== "ENTRADA" && rapidos.length > 0 && (
            <p className="-mb-1 text-[0.8125rem] text-grafite [@media(max-height:700px)]:sr-only">
              Valores que você mais usa
            </p>
          )}
          {tipo !== "ENTRADA" && rapidos.length > 0 && (
            <div
              className="fileira relative -mx-4 flex gap-2 px-4"
              role="group"
              aria-label="Valores rápidos"
            >
              {rapidos.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setValor(paraOTeclado(v))}
                  aria-label={`Preencher ${comCifrao(v)}`}
                  className="tabular min-h-[40px] shrink-0 rounded-full bg-cartao px-3.5 text-[0.9375rem] font-medium text-tinta shadow-baixa"
                >
                  {emReais(v)}
                </button>
              ))}
            </div>
          )}

          <Teclado valor={valor} aoMudar={setValor} />

          {erro && (
            <p role="alert" className="text-[0.875rem] text-atencao">
              {erro}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setEtapa("valor")}
            className="flex min-h-[44px] w-full items-baseline justify-between gap-3 rounded-folha bg-cartao px-4 py-2 text-left shadow-baixa"
          >
            <span className="text-[0.875rem] text-grafite">
              {nomeDoTipo(tipo)}
            </span>
            <span className="tabular text-[1.25rem] font-semibold">
              {conta ? comCifrao(conta.totalCents) : "R$ 0"}
            </span>
          </button>

          {tipo === "DIARIO" && !creditoFixo && (
            <Marcacoes>
              <Chip
                ligado={marcado.credito}
                aoTocar={() =>
                  setMarcado((m) => ({ ...m, credito: !m.credito }))
                }
              >
                No crédito
              </Chip>
              <span className="text-[0.7812rem] leading-snug text-fosco">
                {marcado.credito
                  ? "Vai para a fatura do cartão e não mexe no saldo de agora."
                  : "Pago na hora (débito, Pix, dinheiro). Se foi no cartão de crédito, marque."}
              </span>
            </Marcacoes>
          )}

          {parcelavel && (
            <Marcacoes>
              <label className="flex items-center gap-2 text-[0.875rem] text-grafite">
                Em
                <select
                  value={vezes}
                  onChange={(e) => setVezes(Number(e.target.value))}
                  className="rounded-folha border border-regua bg-cartao px-2 py-2 text-[0.9375rem]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? "1 vez" : `${n}x`}
                    </option>
                  ))}
                </select>
              </label>
              {vezes > 1 && (
                <span className="text-[0.7812rem] leading-snug text-fosco">
                  {conta
                    ? `Total de ${comCifrao(conta.totalCents)} em ${vezes}x de ${textoDasParcelas(dividirEmParcelas(conta.totalCents, vezes))}`
                    : "Digite o valor total da compra"}
                  . Uma por mês a partir de {dataOk ? curta(quando) : "…"}
                  {tipo === "SAIDA"
                    ? "; as futuras entram como previstas."
                    : ", cada uma na fatura do seu mês."}
                </span>
              )}
            </Marcacoes>
          )}

          {(daColuna.length > 0 || tipo !== "ENTRADA") && (
            <div>
              <Sobrescrito>
                {tipo === "ENTRADA" ? "De onde veio" : "Para onde foi"}
              </Sobrescrito>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {daColuna.map((c) => (
                  <Chip
                    key={c.id}
                    ligado={escolhida === c.id}
                    aoTocar={() =>
                      setCategoria(escolhida === c.id ? null : c.id)
                    }
                  >
                    {c.nome}
                  </Chip>
                ))}
                {novaCategoria === null && (
                  <button
                    type="button"
                    onClick={() => setNovaCategoria("")}
                    className="min-h-[44px] rounded-full border border-dashed border-regua px-4 text-[0.875rem] text-grafite"
                  >
                    + Nova
                  </button>
                )}
              </div>
              {novaCategoria !== null && (
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nome = novaCategoria.trim();
                    if (!nome) return;
                    const id = idDoNome(nome);
                    const existe = categorias.find((c) => c.id === id);
                    if (!existe) {
                      guardarCategorias([
                        ...categorias,
                        { id, nome, tipos: [tipo] },
                      ]);
                    } else if (!daColuna.some((c) => c.id === id)) {
                      // Já existe noutra coluna: passa a valer nesta também.
                      guardarCategorias(
                        categorias.map((c) =>
                          c.id === id ? { ...c, tipos: [...c.tipos, tipo] } : c,
                        ),
                      );
                    }
                    setCategoria(id);
                    setNovaCategoria(null);
                  }}
                >
                  <CampoDeTexto
                    valor={novaCategoria}
                    aoMudar={setNovaCategoria}
                    placeholder="Nome da categoria"
                    maxLength={40}
                  />
                  <Botao submit tipo="primario" className="mt-1.5 shrink-0">
                    Criar
                  </Botao>
                </form>
              )}
              {sugestao && (
                <p className="mt-1.5 text-[0.7812rem] text-fosco">
                  Da última vez, “{nota.trim()}” foi{" "}
                  <button
                    type="button"
                    onClick={() => setCategoria(sugestao)}
                    className="font-medium text-tinta underline"
                  >
                    {nomeDaCategoria(categorias, sugestao)}
                  </button>
                  .
                </p>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <CampoDeTexto
              valor={nota}
              aoMudar={setNota}
              placeholder="Observação"
              maxLength={500}
            />
            <input
              type="date"
              value={quando}
              onChange={(e) => setQuando(e.target.value)}
              aria-label="Dia do lançamento"
              className="tabular mt-1.5 w-[150px] shrink-0 rounded-folha border border-regua bg-cartao px-3 py-3 text-[0.9375rem] outline-none focus:border-saldo"
            />
          </div>
          {dataOk && quando !== data && (
            <p className="!mt-1.5 text-[0.7812rem] text-fosco">
              {porExtenso(quando)}
            </p>
          )}

          {editando && lancamento.previsto && (
            <Marcacoes>
              <Chip ligado={aconteceu} aoTocar={() => setAconteceu(!aconteceu)}>
                Aconteceu
              </Chip>
              <span className="text-[0.7812rem] leading-snug text-fosco">
                Isto é uma previsão. Marque quando acontecer de verdade.
              </span>
            </Marcacoes>
          )}

          {tipo === "ENTRADA" && (
            <Marcacoes>
              <Chip
                ligado={marcado.rendaPropria}
                aoTocar={() =>
                  setMarcado((m) => ({ ...m, rendaPropria: !m.rendaPropria }))
                }
              >
                Salário (dinheiro seu)
              </Chip>
              <span className="text-[0.7812rem] leading-snug text-fosco">
                Salário, freela, trabalho. Repasse de fora e resgate não contam.
              </span>
            </Marcacoes>
          )}

          {tipo === "SAIDA" && (
            <details
              className="rounded-folha bg-cartao px-3 py-2 shadow-baixa"
              open={marcado.investimento || marcado.apartamento}
            >
              <summary className="min-h-[44px] cursor-pointer py-1.5 text-[0.8438rem] text-grafite">
                Marcações para o fim do mês (opcional)
              </summary>
              <div className="space-y-2 pb-1 pt-1">
                {escolhida === "investimento" ? (
                  <p className="text-[0.7812rem] text-fosco">
                    Conta como investimento (pela categoria).
                  </p>
                ) : (
                  <Marcacoes>
                    <Chip
                      ligado={marcado.investimento}
                      aoTocar={() =>
                        setMarcado((m) => ({
                          ...m,
                          investimento: !m.investimento,
                        }))
                      }
                    >
                      Investimento
                    </Chip>
                    <span className="text-[0.7812rem] leading-snug text-fosco">
                      Aparece como “Investido” no fim do mês. Continua saindo da
                      conta.
                    </span>
                  </Marcacoes>
                )}
                {escolhida === "apartamento" ? (
                  <p className="text-[0.7812rem] text-fosco">
                    Conta como do apartamento (pela categoria): entra na divisão
                    com a outra pessoa.
                  </p>
                ) : (
                  <Marcacoes>
                    <Chip
                      ligado={marcado.apartamento}
                      aoTocar={() =>
                        setMarcado((m) => ({
                          ...m,
                          apartamento: !m.apartamento,
                        }))
                      }
                    >
                      Dividir com a outra pessoa
                    </Chip>
                    <span className="text-[0.7812rem] leading-snug text-fosco">
                      Entra na divisão do apartamento com a outra pessoa (o
                      rateio de Ajustes).
                    </span>
                  </Marcacoes>
                )}
              </div>
            </details>
          )}

          {editando && (
            <button
              type="button"
              onClick={() => {
                if (!conta) return;
                // O gasto que se repete sem ser fixo: mesmo valor, mesma nota,
                // mesma categoria — só a data é a de hoje.
                loja.salvarLancamento({
                  data: hoje(),
                  tipo,
                  valorCents: conta.totalCents,
                  nota: nota.trim() || null,
                  categoria: escolhida,
                  previsto: false,
                  rendaPropria: tipo === "ENTRADA" && marcado.rendaPropria,
                  investimento: comInvestimento,
                  apartamento: comApartamento,
                  credito: noCartao,
                  fixoId: null,
                });
                aoFechar();
              }}
              className="text-[0.8438rem] text-grafite underline"
            >
              Lançar um igual hoje
            </button>
          )}

          {erro && (
            <p role="alert" className="text-[0.875rem] text-atencao">
              {erro}
            </p>
          )}
        </div>
      )}
    </Folha>
  );
}

function Marcacoes({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

function Chip({
  ligado,
  aoTocar,
  children,
}: {
  ligado: boolean;
  aoTocar: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={aoTocar}
      aria-pressed={ligado}
      className={`min-h-[44px] rounded-full px-4 text-[0.875rem] shadow-baixa ${
        ligado
          ? "bg-saldo font-semibold text-saldo-tinta"
          : "bg-cartao text-grafite"
      }`}
    >
      {ligado ? <span aria-hidden>✓ </span> : ""}
      {children}
    </button>
  );
}

/** "R$ 14" quando todas são iguais; "R$ 14 e R$ 13" quando o total não divide certo. */
function textoDasParcelas(valores: number[]): string {
  const maior = valores[0];
  const menor = valores[valores.length - 1];
  return maior === menor
    ? comCifrao(maior)
    : `${comCifrao(maior)} ou ${comCifrao(menor)}`;
}
