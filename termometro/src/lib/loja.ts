"use client";

import {
  CHAVE_DOS_ATALHOS,
  escreverAtalhos,
  lerAtalhos,
  type AtalhoFixo,
} from "./atalhos";
import {
  CHAVE_DOS_VALORES,
  escreverPreferencias,
  lerPreferencias,
  type PreferenciasDeValores,
} from "./valores-rapidos";
import {
  CHAVE_DAS_CATEGORIAS,
  escreverCategorias,
  lerCategorias,
  type Categoria,
} from "./categorias";
import { hoje as dataDeHoje, mesesDepois, somarDias } from "./datas";
import { aoReal, comCifrao } from "./dinheiro";
import { previstoParaConfirmar } from "./conciliar";
import {
  APAGADA_PELO_APP_IMPOSTO,
  CHAVE_DOS_IMPOSTOS,
  IMPOSTO_AJUSTADO,
  chaveDoFaturamento,
  escreverConfigDosImpostos,
  guiasDosImpostos,
  lerConfigDosImpostos,
  planoDosImpostos,
  prefixoDoFaturamento,
  type ConfigDosImpostos,
} from "./impostos";
import { reajustarPrevistos } from "./previsao-do-fixo";
import {
  APAGADA_PELO_APP,
  FATURA_AJUSTADA,
  faturasDebitadas,
  CHAVE_DA_CONFERENCIA,
  DIAS_ENTRE_CONFERENCIAS,
  CHAVE_DO_CARTAO,
  CHAVE_DO_PAGAMENTO_PADRAO,
  nasceNoCredito,
  NOTA_DA_FATURA,
  idDaSaidaDaFatura,
  lerCartao,
  planoDaFatura,
  type Fatura,
} from "./fatura";
import type { Ajustes, Fixo, Lancamento, Tipo } from "./tipos";
import { AJUSTES_PADRAO } from "./tipos";

/**
 * O estado do app dentro do aparelho.
 *
 * O app não pergunta ao servidor a cada tela: ele tem o ano inteiro na mão e
 * faz as contas ali mesmo. São umas centenas de linhas por ano — cabe de sobra,
 * e é o que faz a tela abrir instantânea no metrô, sem sinal.
 *
 * O servidor entra depois: de tempos em tempos o aparelho manda o que mudou
 * aqui e recebe o que mudou lá. Enquanto não dá (sem sinal, avião, elevador), o
 * que você escreveu fica na fila e sobe sozinho quando a internet volta. Nada
 * do que você digitou depende de a rede estar boa naquele segundo.
 */

/**
 * Onde o aparelho guarda os dados. Cada pessoa tem a sua gaveta: o dono fica
 * na de sempre (para não baixar tudo de novo depois da atualização), quem
 * chega por convite ganha uma com o próprio id. Dois que usem o mesmo
 * celular nunca veem o dinheiro um do outro.
 */
const CHAVE_DO_DONO = "termometro.v2";
const chaveDe = (usuarioId: string) =>
  usuarioId === "dono" ? CHAVE_DO_DONO : `${CHAVE_DO_DONO}:${usuarioId}`;

export interface QuemUsa {
  id: string;
  nome: string;
  ehDono: boolean;
}
const ESPERA_ANTES_DE_SINCRONIZAR_MS = 1500;

export type Situacao =
  | "guardado"
  | "enviando"
  | "sem-internet"
  | "erro"
  | "sessao-vencida";

export interface Estado {
  lancamentos: Record<string, Lancamento>;
  fixos: Record<string, Fixo>;
  ajustes: Record<string, { valor: string; atualizadoEm: string }>;
  /** Até onde já lemos do servidor (relógio dele). */
  ate: string | null;
  /** O que ainda não subiu. */
  pendentes: string[];
  /**
   * O que o servidor recusou de vez, com o motivo. Fica gravado até a linha
   * ser editada ou apagada — um aviso que some no próximo sync não é aviso.
   */
  recusados: { id: string; motivo: string }[];
  situacao: Situacao;
  ultimaSincronizacao: string | null;
  recadoDeErro: string | null;
  carregado: boolean;
  /**
   * A primeira sincronização desta abertura já terminou (deu certo ou falhou).
   * Antes dela, o que está na tela é o que o aparelho guardou — pode estar
   * atrás do servidor, e a tela Hoje avisa em vez de jurar o número.
   */
  sincronizou: boolean;
  /** De quem são estes dados. Nulo antes de o app abrir. */
  usuario: QuemUsa | null;
  /**
   * A última ação que ainda dá para desfazer: um Apagar, ou um lançamento de
   * um toque (os botões de valor da tela Hoje). Efêmero de propósito: não é
   * gravado no aparelho nem sincronizado — é só a janela de arrependimento de
   * alguns segundos depois do toque.
   */
  ultimaAcao: { tipo: "apagou" | "lancou"; id: string; rotulo: string } | null;
}

const ESTADO_VAZIO: Estado = {
  lancamentos: {},
  fixos: {},
  ajustes: {},
  ate: null,
  pendentes: [],
  recusados: [],
  situacao: "guardado",
  ultimaSincronizacao: null,
  recadoDeErro: null,
  carregado: false,
  sincronizou: false,
  usuario: null,
  ultimaAcao: null,
};

const agora = () => new Date().toISOString();
const novoId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export class Loja {
  private estado: Estado = ESTADO_VAZIO;
  private chave = CHAVE_DO_DONO;
  private escutando = false;
  private ouvintes = new Set<() => void>();
  private relogioDoEnvio: ReturnType<typeof setTimeout> | null = null;
  private enviando = false;
  /** Alguém pediu para sincronizar enquanto um envio estava no meio. */
  private pedidoDuranteEnvio = false;

  // ---------------------------------------------------------------- leitura

  instantaneo = (): Estado => this.estado;

  assinar = (ouvinte: () => void): (() => void) => {
    this.ouvintes.add(ouvinte);
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  };

  private publicar(mudanca: Partial<Estado>, guardar = true) {
    this.estado = { ...this.estado, ...mudanca };
    if (guardar) this.guardarNoAparelho();
    for (const ouvinte of this.ouvintes) ouvinte();
  }

  // -------------------------------------------------------- vida do aparelho

  /** Lê o que ficou guardado da última vez e já tenta uma sincronização. */
  iniciar(usuario: QuemUsa) {
    if (this.estado.carregado && this.estado.usuario?.id === usuario.id) return;

    // Trocou de pessoa sem recarregar a página (saiu e entrou com outro
    // código): nada do estado de antes pode sobreviver na memória.
    if (this.relogioDoEnvio) clearTimeout(this.relogioDoEnvio);
    this.relogioDoEnvio = null;
    this.estado = ESTADO_VAZIO;
    this.chave = chaveDe(usuario.id);

    let guardado: Partial<Estado> = {};
    try {
      const bruto = localStorage.getItem(this.chave);
      if (bruto) guardado = JSON.parse(bruto) as Partial<Estado>;
    } catch {
      // Safari com dados de site bloqueados, aba privada, armazenamento cheio:
      // o app abre vazio e busca tudo do servidor. Pior é não abrir.
    }

    const recuperado = { ...ESTADO_VAZIO, ...guardado };
    this.publicar(
      {
        ...recuperado,
        pendentes: refazerAFila(recuperado),
        situacao: "guardado",
        recadoDeErro: null,
        carregado: true,
        usuario,
        ultimaAcao: null,
      },
      false,
    );

    void this.sincronizar();

    if (typeof window !== "undefined" && !this.escutando) {
      this.escutando = true;
      window.addEventListener("online", () => void this.sincronizar());
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void this.sincronizar();
      });
      // O iPhone às vezes devolve o app da memória sem avisar a troca de
      // visibilidade (volta do cache de páginas, retomada rápida). Os dois
      // eventos abaixo cobrem essas voltas — cada uma é uma chance de o app
      // descobrir que existe versão nova.
      window.addEventListener("pageshow", () => void this.sincronizar());
      window.addEventListener("focus", () => void this.sincronizar());
    }
  }

  private guardarNoAparelho() {
    try {
      const {
        lancamentos,
        fixos,
        ajustes,
        ate,
        pendentes,
        recusados,
        ultimaSincronizacao,
      } = this.estado;
      localStorage.setItem(
        this.chave,
        JSON.stringify({
          lancamentos,
          fixos,
          ajustes,
          ate,
          pendentes,
          recusados,
          ultimaSincronizacao,
        }),
      );
    } catch {
      // Sem espaço para guardar: o que está na tela continua valendo, e a
      // sincronização leva tudo para o servidor assim que puder.
    }
  }

  // ---------------------------------------------------------------- escrita

  private marcarPendente(chave: string) {
    const pendentes = this.estado.pendentes.includes(chave)
      ? this.estado.pendentes
      : [...this.estado.pendentes, chave];
    // Mexer na linha é a chance de ela passar: a recusa antiga sai daqui.
    const id = chave.slice(2);
    if (this.estado.recusados.some((r) => r.id === id)) {
      this.publicar(
        { recusados: this.estado.recusados.filter((r) => r.id !== id) },
        false,
      );
    }
    // A fila é gravada junto com o dado. Enquanto ela só existia na memória,
    // um lançamento feito no metrô e o app fechado antes de o sinal voltar
    // ficava para sempre só naquele aparelho: o valor estava salvo, mas nada
    // mais lembrava que ele ainda precisava subir.
    this.publicar({ pendentes }, true);
    this.agendarEnvio();
  }

  private agendarEnvio() {
    if (this.relogioDoEnvio) clearTimeout(this.relogioDoEnvio);
    this.relogioDoEnvio = setTimeout(
      () => void this.sincronizar(),
      ESPERA_ANTES_DE_SINCRONIZAR_MS,
    );
  }

  salvarLancamento(
    dados: Omit<Lancamento, "id" | "criadoEm" | "atualizadoEm"> & {
      id?: string;
    },
    opcoes: { conciliar?: boolean } = {},
  ) {
    // Uma entrada ou saída nova que é a confirmação de um previsto (o salário
    // que caiu, a fatura que foi paga) confirma o previsto em vez de somar-se a
    // ele — senão o mesmo salário contaria duas vezes. Só para lançamento novo,
    // e nunca para o diário, que tem regra própria (o real substitui o dia).
    if (
      opcoes.conciliar !== false &&
      !dados.id &&
      !dados.previsto &&
      dados.tipo !== "DIARIO"
    ) {
      const achado = previstoParaConfirmar(
        {
          tipo: dados.tipo,
          data: dados.data,
          valorCents: aoReal(dados.valorCents),
          nota: dados.nota,
          categoria: dados.categoria,
        },
        Object.values(this.estado.lancamentos),
      );
      if (achado) {
        dados = {
          ...dados,
          id: achado.id,
          nota: dados.nota || achado.nota,
          categoria: dados.categoria ?? achado.categoria ?? null,
          rendaPropria: !!(dados.rendaPropria || achado.rendaPropria),
          investimento: !!(dados.investimento || achado.investimento),
          apartamento: !!(dados.apartamento || achado.apartamento),
          fixoId: achado.fixoId ?? null,
        };
      }
    }
    const id = dados.id ?? novoId();
    const anterior = this.estado.lancamentos[id];
    const l: Lancamento = {
      ...dados,
      id,
      // O app não guarda centavos, e esta é a porta por onde todo lançamento
      // entra: arredondar aqui é o que faz a soma das partes bater com o total
      // em toda tela, sem cada tela precisar lembrar disso.
      valorCents: aoReal(dados.valorCents),
      // O servidor recusa nota acima de 500 letras; cortar aqui evita criar
      // uma linha que nunca conseguiria subir.
      nota: dados.nota ? dados.nota.slice(0, 500) : dados.nota,
      criadoEm: anterior?.criadoEm ?? agora(),
      atualizadoEm: agora(),
      apagadoEm: null,
    };
    // Mexer na saída prevista de uma fatura é acertá-la à mão: o app passa a
    // respeitar o valor e o dia, em vez de recalcular por cima na próxima vez.
    // Só quando valor ou dia mudaram de fato: abrir e salvar sem mexer, ou
    // desfazer um apagar, não é acertar nada (e preservaria a marca antiga).
    // Vale para a saída prevista da fatura e para as guias de imposto: o que a
    // pessoa acertou à mão o app não recalcula por cima.
    const marca = id.startsWith("fatura-")
      ? FATURA_AJUSTADA
      : id.startsWith("imposto-")
        ? IMPOSTO_AJUSTADO
        : null;
    if (marca && l.previsto) {
      if (
        anterior &&
        !anterior.apagadoEm &&
        anterior.previsto &&
        (anterior.valorCents !== l.valorCents || anterior.data !== l.data)
      ) {
        l.fixoId = marca;
      } else if (anterior?.fixoId === marca) {
        l.fixoId = marca;
      }
    }
    this.publicar({ lancamentos: { ...this.estado.lancamentos, [id]: l } });
    this.marcarPendente(`l:${id}`);
    // Compra no crédito nova, mudada ou que deixou de ser: a fatura acompanha.
    if (l.credito || anterior?.credito) this.ajustarFatura();
    return l;
  }

  /**
   * Mantém a saída prevista de cada fatura do cartão em dia com as compras no
   * crédito. Roda quando uma compra no crédito muda, quando o cartão é
   * cadastrado e quando a sincronização traz compras de outro aparelho.
   */
  ajustarFatura() {
    // Antes da primeira sincronização este aparelho pode estar com dados de
    // dias atrás: recalcular agora escreveria por cima do que outro aparelho
    // já acertou. Depois do sync (que chama isto de novo) o cálculo é seguro.
    if (!this.estado.sincronizou) return;
    const cartao = lerCartao(this.estado.ajustes[CHAVE_DO_CARTAO]?.valor);
    if (!cartao) return;
    const quando = agora();
    const plano = planoDaFatura(
      Object.values(this.estado.lancamentos),
      cartao,
      quando,
      this.estado.usuario?.id ?? "dono",
      dataDeHoje(),
    );
    if (
      plano.salvar.length === 0 &&
      plano.apagar.length === 0 &&
      !cartao.debitoAutomatico
    ) {
      return;
    }

    const lancamentos = { ...this.estado.lancamentos };
    const pendentes = new Set(this.estado.pendentes);
    for (const l of plano.salvar) {
      lancamentos[l.id] = l;
      pendentes.add(`l:${l.id}`);
    }
    for (const id of plano.apagar) {
      const atual = lancamentos[id];
      if (!atual) continue;
      lancamentos[id] = {
        ...atual,
        fixoId: APAGADA_PELO_APP,
        apagadoEm: quando,
        atualizadoEm: quando,
      };
      pendentes.add(`l:${id}`);
    }
    // Débito automático: a fatura cujo vencimento chegou está paga.
    const debitadas = cartao.debitoAutomatico
      ? faturasDebitadas(Object.values(lancamentos), dataDeHoje())
      : [];
    for (const id of debitadas) {
      lancamentos[id] = {
        ...lancamentos[id],
        previsto: false,
        atualizadoEm: quando,
      };
      pendentes.add(`l:${id}`);
    }
    if (
      plano.salvar.length === 0 &&
      plano.apagar.length === 0 &&
      debitadas.length === 0
    ) {
      return;
    }
    this.publicar({ lancamentos, pendentes: [...pendentes] });
    this.agendarEnvio();
  }

  /**
   * Pagar a fatura: por padrão a saída é hoje e com o total de agora; dia e
   * valor podem ser os que o banco cobrou de fato. Escreve a
   * saída direto (e não confirma a prevista), para não depender de a previsão
   * estar em dia nem de ninguém a ter apagado antes.
   */
  pagarFatura(fatura: Fatura, dia: string, valorCents?: number) {
    const id = idDaSaidaDaFatura(fatura.id, this.estado.usuario?.id ?? "dono");
    this.salvarLancamento({
      id,
      data: dia,
      tipo: "SAIDA",
      valorCents: valorCents ?? fatura.totalCents,
      nota: NOTA_DA_FATURA,
      categoria: "fatura",
      previsto: false,
      rendaPropria: false,
      investimento: false,
      apartamento: false,
      credito: false,
      fixoId: null,
    });
  }

  /**
   * Usar o valor do banco numa fatura que ainda não foi paga. Vira a saída
   * prevista "acertada": a Conta, a coluna Fatura, a Sobra e o "Paguei a
   * fatura" passam a falar do valor do banco. Pensado para a fatura que já
   * fechou (o valor é final); na aberta, novas compras não entrariam.
   */
  acertarFatura(fatura: Fatura, valorCents: number) {
    const id = idDaSaidaDaFatura(fatura.id, this.estado.usuario?.id ?? "dono");
    const atual = this.estado.lancamentos[id];
    if (atual && !atual.apagadoEm && !atual.previsto) return; // já paga
    this.salvarLancamento({
      id,
      data: atual && !atual.apagadoEm ? atual.data : fatura.vencimento,
      tipo: "SAIDA",
      valorCents,
      nota: NOTA_DA_FATURA,
      categoria: "fatura",
      previsto: true,
      rendaPropria: false,
      investimento: false,
      apartamento: false,
      credito: false,
      fixoId: FATURA_AJUSTADA,
    });
    this.registrarConferencia();
  }

  /**
   * A diferença entre o banco e o app, lançada como uma compra no crédito
   * ("Ajuste com o banco") dentro do ciclo da fatura. Serve para a fatura
   * aberta: as compras novas continuam somando por cima.
   */
  lancarDiferencaDaFatura(fatura: Fatura, diferencaCents: number) {
    if (diferencaCents <= 0) return;
    const dia =
      fatura.estado === "aberta"
        ? dataDeHoje()
        : somarDias(fatura.fechamento, -1);
    this.salvarLancamento({
      data: dia,
      tipo: "DIARIO",
      valorCents: diferencaCents,
      nota: "Ajuste com o banco",
      categoria: null,
      previsto: false,
      rendaPropria: false,
      investimento: false,
      apartamento: false,
      credito: true,
      fixoId: null,
    });
    this.registrarConferencia();
  }

  /**
   * Mantém as guias de imposto previstas em dia com a configuração e com os
   * faturamentos confirmados. Como `ajustarFatura`: só depois da primeira
   * sincronização, e sem desfazer o que a pessoa apagou ou acertou à mão.
   */
  atualizarImpostos() {
    if (!this.estado.sincronizou) return;
    const config = lerConfigDosImpostos(
      this.estado.ajustes[CHAVE_DOS_IMPOSTOS]?.valor,
    );
    if (!config) return;
    const hojeStr = dataDeHoje();
    const confirmados: Record<string, number> = {};
    for (const [chave, a] of Object.entries(this.estado.ajustes)) {
      if (!chave.startsWith(prefixoDoFaturamento)) continue;
      const n = Number(a.valor);
      if (Number.isFinite(n) && n > 0)
        confirmados[chave.slice(prefixoDoFaturamento.length)] = n;
    }
    const quando = agora();
    const plano = planoDosImpostos({
      existentes: Object.values(this.estado.lancamentos),
      guias: guiasDosImpostos({
        config,
        confirmados,
        de: hojeStr,
        ate: mesesDepois(hojeStr, 12),
      }),
      agora: quando,
      hoje: hojeStr,
      usuarioId: this.estado.usuario?.id ?? "dono",
    });
    if (plano.salvar.length === 0 && plano.apagar.length === 0) return;

    const lancamentos = { ...this.estado.lancamentos };
    const pendentes = new Set(this.estado.pendentes);
    for (const l of plano.salvar) {
      lancamentos[l.id] = { ...l, valorCents: aoReal(l.valorCents) };
      pendentes.add(`l:${l.id}`);
    }
    for (const id of plano.apagar) {
      const atual = lancamentos[id];
      if (!atual) continue;
      lancamentos[id] = {
        ...atual,
        fixoId: APAGADA_PELO_APP_IMPOSTO,
        apagadoEm: quando,
        atualizadoEm: quando,
      };
      pendentes.add(`l:${id}`);
    }
    this.publicar({ lancamentos, pendentes: [...pendentes] });
    this.agendarEnvio();
  }

  salvarImpostos(config: ConfigDosImpostos) {
    this.definirAjuste(CHAVE_DOS_IMPOSTOS, escreverConfigDosImpostos(config));
  }

  /** O faturamento real de um mês ("AAAA-MM"): o DAS do mês seguinte passa a ser exato. */
  confirmarFaturamento(competencia: string, cents: number) {
    this.definirAjuste(chaveDoFaturamento(competencia), String(aoReal(cents)));
  }

  /** Marca hoje como o dia em que a fatura foi conferida com o banco. */
  registrarConferencia() {
    this.definirAjuste(CHAVE_DA_CONFERENCIA, dataDeHoje());
  }

  /** "Depois": o lembrete volta em dois dias, e não amanhã nem na semana que vem. */
  adiarConferencia() {
    this.definirAjuste(
      CHAVE_DA_CONFERENCIA,
      somarDias(dataDeHoje(), -(DIAS_ENTRE_CONFERENCIAS - 2)),
    );
  }

  /** Vários de uma vez (a importação, a previsão do ano inteiro). */
  salvarVariosLancamentos(lista: Lancamento[]) {
    if (lista.length === 0) return;
    const lancamentos = { ...this.estado.lancamentos };
    const pendentes = new Set(this.estado.pendentes);
    for (const l of lista) {
      lancamentos[l.id] = {
        ...l,
        valorCents: aoReal(l.valorCents),
        atualizadoEm: l.atualizadoEm ?? agora(),
      };
      pendentes.add(`l:${l.id}`);
    }
    this.publicar({ lancamentos, pendentes: [...pendentes] });
    this.agendarEnvio();
  }

  private relogioDoDesfazer: ReturnType<typeof setTimeout> | null = null;

  /** Abre a janela de arrependimento e a fecha sozinha em seis segundos. */
  private abrirDesfazer(acao: NonNullable<Estado["ultimaAcao"]>) {
    this.publicar({ ultimaAcao: acao }, false);
    if (this.relogioDoDesfazer) clearTimeout(this.relogioDoDesfazer);
    this.relogioDoDesfazer = setTimeout(() => {
      if (this.estado.ultimaAcao?.id === acao.id)
        this.publicar({ ultimaAcao: null }, false);
    }, 6000);
  }

  apagarLancamento(id: string) {
    const atual = this.estado.lancamentos[id];
    if (!atual) return;
    const l: Lancamento = {
      ...atual,
      apagadoEm: agora(),
      atualizadoEm: agora(),
    };
    this.publicar({ lancamentos: { ...this.estado.lancamentos, [id]: l } });
    this.marcarPendente(`l:${id}`);
    // Apagar é soft-delete, então desfazer é barato — e um toque errado em
    // Apagar deixa de custar o valor inteiro digitado de novo.
    this.abrirDesfazer({
      tipo: "apagou",
      id,
      // "Apagado: lançamento" não dizia qual; o valor e o tipo dizem.
      rotulo:
        atual.nota?.trim() ||
        `${comCifrao(atual.valorCents)} ${
          atual.tipo === "ENTRADA"
            ? "de entrada"
            : atual.credito
              ? "no crédito"
              : atual.tipo === "DIARIO"
                ? "no diário"
                : "no débito/Pix"
        }`,
    });
    if (atual.credito) this.ajustarFatura();
  }

  /**
   * Um gasto do dia a dia lançado com um toque: o valor, hoje, no Diário, e
   * mais nada. É o botão de R$ 15 da tela Hoje. Sem folha para conferir, a
   * segurança é o Desfazer que aparece logo em seguida.
   */
  lancarRapido(
    valorCents: number,
    data: string,
    extras: {
      categoria?: string | null;
      nota?: string | null;
      credito?: boolean;
    } = {},
  ) {
    const l = this.salvarLancamento({
      data,
      tipo: "DIARIO",
      valorCents,
      nota: extras.nota?.trim() || null,
      categoria: extras.categoria ?? null,
      previsto: false,
      rendaPropria: false,
      investimento: false,
      apartamento: false,
      credito: !!extras.credito,
      fixoId: null,
    });
    this.abrirDesfazer({
      tipo: "lancou",
      id: l.id,
      rotulo: `${comCifrao(l.valorCents)} ${extras.credito ? "no crédito" : "no diário"}`,
    });
    return l;
  }

  desfazer() {
    const alvo = this.estado.ultimaAcao;
    if (!alvo) return;
    this.publicar({ ultimaAcao: null }, false);
    const l = this.estado.lancamentos[alvo.id];
    if (!l) return;

    if (alvo.tipo === "apagou") {
      if (!l.apagadoEm) return;
      // Volta como era, inclusive `previsto`: desfazer não é relançar.
      const { apagadoEm: _, atualizadoEm: __, criadoEm: ___, ...resto } = l;
      this.salvarLancamento(resto);
      return;
    }

    // Desfazer um lançamento de um toque é apagá-lo — sem abrir outra janela
    // de "Apagado", que só confundiria.
    if (l.apagadoEm) return;
    const morto: Lancamento = {
      ...l,
      apagadoEm: agora(),
      atualizadoEm: agora(),
    };
    this.publicar({
      lancamentos: { ...this.estado.lancamentos, [l.id]: morto },
    });
    this.marcarPendente(`l:${l.id}`);
    if (l.credito) this.ajustarFatura();
  }

  /** Confirmar é dizer "aconteceu mesmo, e foi este valor". */
  confirmarLancamento(id: string, valorCents?: number, data?: string) {
    const atual = this.estado.lancamentos[id];
    // Apagado em outro aparelho enquanto a lista estava aberta aqui: confirmar
    // não pode trazê-lo de volta.
    if (!atual || atual.apagadoEm) return;
    this.salvarLancamento({
      ...atual,
      valorCents: valorCents ?? atual.valorCents,
      // Pagar a fatura acontece no dia em que se paga, não no do vencimento: é
      // nesse dia que o dinheiro sai da conta.
      data: data ?? atual.data,
      previsto: false,
    });
  }

  salvarFixo(
    dados: Omit<Fixo, "id" | "criadoEm" | "atualizadoEm"> & { id?: string },
  ) {
    const id = dados.id ?? novoId();
    const anterior = this.estado.fixos[id];
    const f: Fixo = {
      ...dados,
      id,
      valorCents: aoReal(dados.valorCents),
      nota: dados.nota ? dados.nota.slice(0, 500) : dados.nota,
      criadoEm: anterior?.criadoEm ?? agora(),
      atualizadoEm: agora(),
      apagadoEm: null,
    };
    this.publicar({ fixos: { ...this.estado.fixos, [id]: f } });
    this.marcarPendente(`f:${id}`);
    // A previsão já escrita acompanha o fixo (valor, dia, desligar).
    const { salvar } = reajustarPrevistos({
      anterior,
      novo: f,
      lancamentos: Object.values(this.estado.lancamentos),
      hoje: dataDeHoje(),
      ate: `${Number(dataDeHoje().slice(0, 4)) + 1}-12-31`,
      agora: f.atualizadoEm ?? agora(),
    });
    if (salvar.length > 0) {
      const lancamentos = { ...this.estado.lancamentos };
      const pendentes = new Set(this.estado.pendentes);
      for (const l of salvar) {
        lancamentos[l.id] = l;
        pendentes.add(`l:${l.id}`);
      }
      this.publicar({ lancamentos, pendentes: [...pendentes] });
      this.agendarEnvio();
    }
    return f;
  }

  /**
   * Apagar um fixo leva junto os lançamentos PREVISTOS e futuros que nasceram
   * dele. Sem isso, apagar e recriar um fixo deixava quinze meses de previsão
   * órfã na tela, sem nenhum jeito de limpar. O que já aconteceu (confirmado)
   * e o que já passou ficam: são história, não previsão.
   */
  apagarFixo(id: string) {
    const atual = this.estado.fixos[id];
    if (!atual) return;
    const quando = agora();
    const f: Fixo = { ...atual, apagadoEm: quando, atualizadoEm: quando };

    const hojeStr = dataDeHoje();
    const lancamentos = { ...this.estado.lancamentos };
    const orfaos: string[] = [];
    for (const l of Object.values(lancamentos)) {
      if (l.fixoId !== id || !l.previsto || l.apagadoEm || l.data < hojeStr)
        continue;
      lancamentos[l.id] = { ...l, apagadoEm: quando, atualizadoEm: quando };
      orfaos.push(l.id);
    }

    this.publicar({ fixos: { ...this.estado.fixos, [id]: f }, lancamentos });
    this.marcarPendente(`f:${id}`);
    for (const lid of orfaos) this.marcarPendente(`l:${lid}`);
  }

  definirAjuste(chave: string, valor: string) {
    const ajustes = {
      ...this.estado.ajustes,
      [chave]: { valor, atualizadoEm: agora() },
    };
    this.publicar({ ajustes });
    this.marcarPendente(`a:${chave}`);
    // Cadastrar (ou mudar) o cartão muda as faturas de todas as compras no crédito.
    if (chave === CHAVE_DO_CARTAO) this.ajustarFatura();
    if (
      chave === CHAVE_DOS_IMPOSTOS ||
      chave.startsWith(prefixoDoFaturamento)
    ) {
      this.atualizarImpostos();
    }
  }

  /** Apaga tudo deste aparelho e do servidor. Só a tela de Ajustes chama. */
  async apagarTudo() {
    const quando = agora();
    const lancamentos = Object.fromEntries(
      Object.entries(this.estado.lancamentos).map(([id, l]) => [
        id,
        { ...l, apagadoEm: quando, atualizadoEm: quando },
      ]),
    );
    const fixos = Object.fromEntries(
      Object.entries(this.estado.fixos).map(([id, f]) => [
        id,
        { ...f, apagadoEm: quando, atualizadoEm: quando },
      ]),
    );
    // Os ajustes pendentes (categorias recém-mexidas, saldo de abertura) não
    // têm nada a ver com o apagão e continuam na fila — substituí-la inteira
    // descartava essas mudanças em silêncio.
    const pendentes = [
      ...this.estado.pendentes.filter((c) => c.startsWith("a:")),
      ...Object.keys(lancamentos).map((id) => `l:${id}`),
      ...Object.keys(fixos).map((id) => `f:${id}`),
    ];
    this.publicar({ lancamentos, fixos, pendentes });
    await this.sincronizar();
  }

  /**
   * Recomeçar do zero com um ponto de partida certo.
   *
   * Apaga lançamentos e fixos (como "Apagar tudo"), e em seguida diz ao app com
   * quanto começar: o saldo da conta hoje e, se houver, o valor que o banco
   * mostra na fatura atual do cartão. As saídas de fatura apagadas ficam soltas
   * (`APAGADA_PELO_APP`) para a fatura nova poder escrever a dela; sem isso o
   * app trataria as velhas como "a pessoa não quer essa" e não as recriaria.
   * Cartão, categorias e padrões continuam.
   */
  async recomecar(inicio: { saldoCents: number; faturaCents: number }) {
    const quando = agora();
    const lancamentos = Object.fromEntries(
      Object.entries(this.estado.lancamentos).map(([id, l]) => [
        id,
        {
          ...l,
          // As saídas da fatura e as guias de imposto apagadas aqui ficam
          // marcadas como "apagadas pelo app": sem isso, contariam como
          // decisão da pessoa e nunca mais seriam previstas.
          fixoId: id.startsWith("fatura-")
            ? APAGADA_PELO_APP
            : id.startsWith("imposto-")
              ? APAGADA_PELO_APP_IMPOSTO
              : l.fixoId,
          apagadoEm: quando,
          atualizadoEm: quando,
        },
      ]),
    );
    const fixos = Object.fromEntries(
      Object.entries(this.estado.fixos).map(([id, f]) => [
        id,
        { ...f, apagadoEm: quando, atualizadoEm: quando },
      ]),
    );
    const pendentes = [
      ...this.estado.pendentes.filter((c) => c.startsWith("a:")),
      ...Object.keys(lancamentos).map((id) => `l:${id}`),
      ...Object.keys(fixos).map((id) => `f:${id}`),
    ];
    this.publicar({ lancamentos, fixos, pendentes });

    const hojeStr = dataDeHoje();
    const ano = Number(hojeStr.slice(0, 4));
    this.definirAjuste(chaveDoSaldo(ano), String(aoReal(inicio.saldoCents)));
    const temCartao = !!lerCartao(this.estado.ajustes[CHAVE_DO_CARTAO]?.valor);
    if (temCartao && inicio.faturaCents > 0) {
      this.salvarLancamento({
        data: hojeStr,
        tipo: "DIARIO",
        valorCents: inicio.faturaCents,
        nota: "Fatura atual do cartão (ponto de partida)",
        categoria: null,
        previsto: false,
        rendaPropria: false,
        investimento: false,
        apartamento: false,
        credito: true,
        fixoId: null,
      });
    }
    await this.sincronizar();
  }

  // --------------------------------------------------------- sincronização

  async sincronizar(): Promise<void> {
    if (this.enviando) {
      this.pedidoDuranteEnvio = true;
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      this.publicar({ situacao: "sem-internet", sincronizou: true }, false);
      return;
    }

    this.enviando = true;
    this.pedidoDuranteEnvio = false;
    // Em lotes: o servidor aceita até 2000 lançamentos por pedido, e um backup
    // restaurado pode ter mais. Um pedido acima do teto era 400 determinístico
    // — e a fila travava para sempre. O que sobrar vai no próximo envio.
    const enviados = primeirosDaFila(this.estado.pendentes);
    const relogioNoEnvio = new Map<string, string | undefined>();
    for (const chave of enviados)
      relogioNoEnvio.set(chave, this.relogioDe(chave));

    if (enviados.length > 0) this.publicar({ situacao: "enviando" }, false);

    try {
      // Com prazo. O iPhone congela o app com o pedido no meio do caminho, e
      // um pedido que nunca responde deixava `enviando` preso para sempre:
      // nenhuma sincronização depois disso — nem a que descobriria a versão
      // nova. Vinte segundos é muito mais do que um sync leva.
      const prazo = new AbortController();
      const relogioDoPrazo = setTimeout(() => prazo.abort(), 20_000);
      const resposta = await fetch("/api/sync", {
        method: "POST",
        signal: prazo.signal,
        headers: {
          "content-type": "application/json",
          "x-versao": VERSAO_DO_APP,
        },
        body: JSON.stringify({
          desde: this.estado.ate,
          lancamentos: enviados
            .filter((c) => c.startsWith("l:"))
            .map((c) => this.estado.lancamentos[c.slice(2)])
            .filter(Boolean),
          fixos: enviados
            .filter((c) => c.startsWith("f:"))
            .map((c) => this.estado.fixos[c.slice(2)])
            .filter(Boolean),
          ajustes: enviados
            .filter((c) => c.startsWith("a:"))
            .map((c) => {
              const chave = c.slice(2);
              const a = this.estado.ajustes[chave];
              return a
                ? { chave, valor: a.valor, atualizadoEm: a.atualizadoEm }
                : null;
            })
            .filter(Boolean),
        }),
      });

      clearTimeout(relogioDoPrazo);
      if (resposta.status === 401 || resposta.redirected) {
        // A sessão venceu no meio do uso. Navegar à força para /entrar jogava
        // fora o que estava sendo digitado; o dado está salvo no aparelho, e
        // um aviso na tela resolve sem destruir nada.
        this.publicar({ situacao: "sessao-vencida", sincronizou: true }, false);
        return;
      }
      if (!resposta.ok) {
        throw new Error(`O servidor respondeu ${resposta.status}.`);
      }
      const versaoDoServidor = resposta.headers.get("x-versao");
      if (versaoDoServidor && versaoDoServidor !== VERSAO_DO_APP) {
        recarregarQuandoSeguro(versaoDoServidor);
      }

      const vindo = (await resposta.json()) as {
        ate: string;
        recusados?: { id: string; motivo: string }[];
        lancamentos: Lancamento[];
        fixos: Fixo[];
        ajustes: { chave: string; valor: string; atualizadoEm: string }[];
      };

      // O que o servidor recusou de vez (valor impossível, data que não
      // existe) sai da fila — reenviar daria a mesma recusa para sempre, e a
      // fila travada era pior que a linha perdida: nada mais subia. A linha
      // continua no aparelho, e o recado diz qual foi e por quê.
      const recusadas = new Set((vindo.recusados ?? []).map((r) => r.id));

      // Sai da fila só o que não foi mexido de novo enquanto o pedido ia e
      // voltava. O que mudou no meio do caminho fica, e sobe no próximo envio.
      let pendentes = this.estado.pendentes.filter((chave) => {
        if (recusadas.has(chave.slice(2))) return false;
        if (!relogioNoEnvio.has(chave)) return true;
        return this.relogioDe(chave) !== relogioNoEnvio.get(chave);
      });
      const naFila = new Set(pendentes);
      const vencidas = new Set<string>();

      // Quem vale, linha a linha. Sem mudança pendente aqui, vale a do
      // servidor, sempre: ele já decidiu entre os aparelhos. Comparar os
      // relógios nesse caso deixava um aparelho com o relógio adiantado preso
      // na versão velha dele, mostrando números diferentes dos outros. Com
      // mudança pendente, vale a mais nova; se for a do servidor, a daqui sai
      // da fila (subir depois seria recusado, e a diferença ficaria para sempre).
      const vale = (chave: string, deLa?: string, daqui?: string): boolean => {
        if (!naFila.has(chave)) return true;
        if ((deLa ?? "") > (daqui ?? "")) {
          vencidas.add(chave);
          return true;
        }
        return false;
      };

      const lancamentos = { ...this.estado.lancamentos };
      for (const l of vindo.lancamentos) {
        const meu = lancamentos[l.id];
        if (!meu || vale(`l:${l.id}`, l.atualizadoEm, meu.atualizadoEm))
          lancamentos[l.id] = l;
      }
      const fixos = { ...this.estado.fixos };
      for (const f of vindo.fixos) {
        const meu = fixos[f.id];
        if (!meu || vale(`f:${f.id}`, f.atualizadoEm, meu.atualizadoEm))
          fixos[f.id] = f;
      }
      const ajustes = { ...this.estado.ajustes };
      for (const a of vindo.ajustes) {
        const meu = ajustes[a.chave];
        if (!meu || vale(`a:${a.chave}`, a.atualizadoEm, meu.atualizadoEm)) {
          ajustes[a.chave] = { valor: a.valor, atualizadoEm: a.atualizadoEm };
        }
      }
      if (vencidas.size > 0)
        pendentes = pendentes.filter((c) => !vencidas.has(c));

      const recusadosAgora = vindo.recusados ?? [];
      const recusados = [
        ...this.estado.recusados.filter((r) => !recusadas.has(r.id)),
        ...recusadosAgora,
      ];

      this.publicar({
        lancamentos,
        fixos,
        ajustes,
        pendentes,
        recusados,
        ate: vindo.ate,
        situacao: "guardado",
        ultimaSincronizacao: agora(),
        recadoDeErro: null,
        sincronizou: true,
      });
      // Compras no crédito feitas por outro aparelho (ou pela notificação do
      // banco) chegam aqui: a fatura delas é escrita agora.
      this.ajustarFatura();
      this.atualizarImpostos();
    } catch (erro) {
      const semRede =
        typeof navigator !== "undefined" && navigator.onLine === false;
      this.publicar(
        {
          situacao: semRede ? "sem-internet" : "erro",
          recadoDeErro: erro instanceof Error ? erro.message : String(erro),
          sincronizou: true,
        },
        false,
      );
    } finally {
      this.enviando = false;
      // Reagendar só quando faz sentido: o envio deu certo e sobrou fila (o
      // próximo lote, ou algo que mudou no meio), ou alguém bateu na porta
      // durante o envio. Em ERRO, não: reagendar a cada 1,5 s para sempre era
      // martelar um servidor caído, e um pedido que o servidor recusa de forma
      // determinística viraria um loop eterno. O erro espera a próxima
      // escrita, a volta da internet ou a tela ficar visível — como sempre.
      const deuCerto = this.estado.situacao === "guardado";
      if (
        (deuCerto && this.estado.pendentes.length > 0) ||
        (deuCerto && this.pedidoDuranteEnvio)
      ) {
        this.agendarEnvio();
      }
    }
  }

  private relogioDe(chave: string): string | undefined {
    const id = chave.slice(2);
    if (chave.startsWith("l:"))
      return this.estado.lancamentos[id]?.atualizadoEm;
    if (chave.startsWith("f:")) return this.estado.fixos[id]?.atualizadoEm;
    return this.estado.ajustes[id]?.atualizadoEm;
  }
}

export const loja = new Loja();

export const VERSAO_DO_APP = process.env.NEXT_PUBLIC_VERSAO ?? "local";
const CHAVE_DO_RECARREGO = "termometro.recarregouPara";

/**
 * Saiu versão nova: recarrega, mas só num momento que não custa nada.
 *
 * Nunca com uma folha aberta nem com o dedo num campo — um lançamento em
 * digitação não pode sumir porque saiu um deploy. Nesses casos fica para o
 * próximo sync (que vem 1,5 s depois de salvar, ou na próxima vez que o app
 * voltar para a frente). E uma vez só por versão: se depois de recarregar o
 * aparelho continuar velho (cache teimoso, rede caindo no meio), não entra em
 * laço — espera a próxima abertura.
 */
function recarregarQuandoSeguro(versaoDoServidor: string) {
  if (typeof window === "undefined") return;
  if (document.visibilityState !== "visible") return;
  if (document.querySelector('[role="dialog"]')) return;
  const foco = document.activeElement?.tagName;
  if (foco === "INPUT" || foco === "TEXTAREA" || foco === "SELECT") return;

  try {
    if (sessionStorage.getItem(CHAVE_DO_RECARREGO) === versaoDoServidor) return;
    sessionStorage.setItem(CHAVE_DO_RECARREGO, versaoDoServidor);
  } catch {
    // Sem sessionStorage (aba privada estrita): recarrega mesmo assim, uma
    // vez por abertura já é o que o `return` acima garantiria.
  }
  window.location.reload();
}

/** O quanto cabe num pedido, folgado abaixo dos tetos do servidor (2000/500/100). */
const LOTE = { "l:": 500, "f:": 100, "a:": 50 } as const;

function primeirosDaFila(pendentes: string[]): string[] {
  const contagem: Record<string, number> = { "l:": 0, "f:": 0, "a:": 0 };
  return pendentes.filter((chave) => {
    const tipo = chave.slice(0, 2) as keyof typeof LOTE;
    if (!(tipo in LOTE)) return false;
    if (contagem[tipo] >= LOTE[tipo]) return false;
    contagem[tipo]++;
    return true;
  });
}

// ------------------------------------------------------------------ leitura

/**
 * A fila, refeita a partir dos próprios dados na abertura do app.
 *
 * Tudo o que mudou depois da última sincronização bem-sucedida volta para a
 * fila. É cinto e suspensório: mesmo que a gravação da fila tenha se perdido —
 * armazenamento cheio, aba anônima, aparelho desligado no meio —, nada que você
 * escreveu deixa de subir. Reenviar o que o servidor já tem não faz mal: ele
 * compara os relógios e ignora o que não é mais novo.
 */
function refazerAFila(estado: Estado): string[] {
  const corte = estado.ultimaSincronizacao;
  const fila = new Set(estado.pendentes);

  for (const l of Object.values(estado.lancamentos)) {
    if (!corte || (l.atualizadoEm ?? "") > corte) fila.add(`l:${l.id}`);
  }
  for (const f of Object.values(estado.fixos)) {
    if (!corte || (f.atualizadoEm ?? "") > corte) fila.add(`f:${f.id}`);
  }
  for (const [chave, a] of Object.entries(estado.ajustes)) {
    if (!corte || a.atualizadoEm > corte) fila.add(`a:${chave}`);
  }
  return [...fila];
}

export function lancamentosVivos(estado: Estado): Lancamento[] {
  return Object.values(estado.lancamentos).filter((l) => !l.apagadoEm);
}

export function fixosVivos(estado: Estado): Fixo[] {
  return Object.values(estado.fixos)
    .filter((f) => !f.apagadoEm)
    .sort((a, b) => a.dia - b.dia || a.tipo.localeCompare(b.tipo));
}

const CHAVE_DO_RATEIO = "rateioApto";
const chaveDoSaldo = (ano: number) => `saldoInicial:${ano}`;

/** O saldo de abertura que a pessoa digitou para este ano, se digitou algum. */
export function saldoInicialExplicito(
  estado: Estado,
  ano: number,
): number | null {
  const bruto = estado.ajustes[chaveDoSaldo(ano)]?.valor;
  if (bruto === undefined) return null;
  const n = Number(bruto);
  return Number.isFinite(n) ? n : null;
}

/** Todos os saldos de abertura digitados à mão, por ano — o combustível da corrente. */
export function saldosIniciaisDigitados(
  estado: Estado,
): Record<number, number> {
  const saldos: Record<number, number> = {};
  for (const [chave, a] of Object.entries(estado.ajustes)) {
    if (!chave.startsWith("saldoInicial:")) continue;
    const ano = Number(chave.slice(13));
    const cents = Number(a.valor);
    if (Number.isFinite(ano) && Number.isFinite(cents)) saldos[ano] = cents;
  }
  return saldos;
}

/** O rateio de quem nunca mexeu nele: 40% era o do apartamento do dono; quem chega começa em 0. */
const rateioPadrao = (estado: Estado) =>
  estado.usuario && !estado.usuario.ehDono
    ? 0
    : AJUSTES_PADRAO.rateioAptoPercent;

export function rateioApto(estado: Estado): number {
  const bruto = estado.ajustes[CHAVE_DO_RATEIO]?.valor;
  const n = Number(bruto);
  return bruto !== undefined && Number.isFinite(n) ? n : rateioPadrao(estado);
}

/** As compras novas nascem no crédito? (cartão cadastrado + a escolha em Ajustes) */
export function comprasNascemNoCredito(estado: Estado): boolean {
  return nasceNoCredito(
    estado.ajustes[CHAVE_DO_PAGAMENTO_PADRAO]?.valor,
    !!lerCartao(estado.ajustes[CHAVE_DO_CARTAO]?.valor),
  );
}

export function ajustesDoAno(estado: Estado, ano: number): Ajustes {
  const rateio = Number(estado.ajustes[CHAVE_DO_RATEIO]?.valor);
  const saldo = Number(estado.ajustes[chaveDoSaldo(ano)]?.valor);
  return {
    ano,
    saldoInicialCents: Number.isFinite(saldo) ? saldo : 0,
    rateioAptoPercent:
      estado.ajustes[CHAVE_DO_RATEIO] !== undefined && Number.isFinite(rateio)
        ? rateio
        : rateioPadrao(estado),
  };
}

/**
 * Passa o pente nos centavos que já estavam guardados.
 *
 * Os 815 lançamentos vieram da planilha com centavos, e daqui em diante nada
 * mais entra com eles. Enquanto os dois convivem, um rodapé pode mostrar 10.150
 * enquanto as parcelas somam 10.151, porque cada uma foi arredondada sozinha na
 * hora de aparecer — a diferença de um real que faz a gente passar meia hora
 * procurando erro onde não tem.
 *
 * Só mexe em quem precisa: o que já é redondo não é tocado, não vira pendência
 * e não sobe de novo. Devolve quantos mudaram, porque uma operação que promete
 * arrumar o passado precisa dizer o tamanho do que fez.
 */
export function arredondarTudo(): { lancamentos: number; fixos: number } {
  const estado = loja.instantaneo();

  const lancamentos = Object.values(estado.lancamentos).filter(
    (l) => !l.apagadoEm && l.valorCents !== aoReal(l.valorCents),
  );
  const fixos = Object.values(estado.fixos).filter(
    (f) => !f.apagadoEm && f.valorCents !== aoReal(f.valorCents),
  );

  if (lancamentos.length > 0) {
    // `atualizadoEm` fica de fora de propósito: `salvarVariosLancamentos`
    // carimba a hora, e é esse carimbo novo que faz a linha ganhar do que está
    // no servidor quando a sincronização comparar as duas.
    loja.salvarVariosLancamentos(
      lancamentos.map(({ atualizadoEm: _, ...resto }) => ({
        ...resto,
        valorCents: aoReal(resto.valorCents),
      })),
    );
  }
  for (const f of fixos) {
    loja.salvarFixo({ ...f, valorCents: aoReal(f.valorCents) });
  }

  for (const [chave, ajuste] of Object.entries(estado.ajustes)) {
    if (!chave.startsWith("saldoInicial:")) continue;
    const cents = Number(ajuste.valor);
    if (Number.isFinite(cents) && cents !== aoReal(cents)) {
      loja.definirAjuste(chave, String(aoReal(cents)));
    }
  }

  return { lancamentos: lancamentos.length, fixos: fixos.length };
}

/** Quantos valores ainda carregam centavos. Zero quer dizer que não há o que fazer. */
export function quantosComCentavos(estado: Estado): number {
  const conta = (v: { valorCents: number; apagadoEm?: string | null }) =>
    !v.apagadoEm && v.valorCents !== aoReal(v.valorCents);
  return (
    Object.values(estado.lancamentos).filter(conta).length +
    Object.values(estado.fixos).filter(conta).length
  );
}

/** As categorias deste aparelho, já lidas do ajuste que sincroniza. */
export function categoriasDe(estado: Estado): Categoria[] {
  return lerCategorias(estado.ajustes[CHAVE_DAS_CATEGORIAS]?.valor);
}

export function guardarCategorias(lista: Categoria[]) {
  loja.definirAjuste(CHAVE_DAS_CATEGORIAS, escreverCategorias(lista));
}

/** Os atalhos de lançamento rápido, do mesmo ajuste que sincroniza. */
export function atalhosDe(estado: Estado): AtalhoFixo[] {
  return lerAtalhos(estado.ajustes[CHAVE_DOS_ATALHOS]?.valor);
}

export function preferenciasDosValores(estado: Estado): PreferenciasDeValores {
  return lerPreferencias(estado.ajustes[CHAVE_DOS_VALORES]?.valor);
}

export function guardarPreferenciasDosValores(p: PreferenciasDeValores) {
  loja.definirAjuste(CHAVE_DOS_VALORES, escreverPreferencias(p));
}

export function guardarAtalhos(lista: AtalhoFixo[]) {
  loja.definirAjuste(CHAVE_DOS_ATALHOS, escreverAtalhos(lista));
}

export function guardarSaldoInicial(ano: number, cents: number) {
  cents = aoReal(cents);
  loja.definirAjuste(chaveDoSaldo(ano), String(Math.round(cents)));
}

export function guardarRateio(percent: number) {
  loja.definirAjuste(CHAVE_DO_RATEIO, String(Math.round(percent)));
}

/** Os anos que têm alguma coisa dentro, do mais novo para o mais velho. */
export function anosComDados(estado: Estado, incluir: number[] = []): number[] {
  const anos = new Set<number>(incluir);
  for (const l of lancamentosVivos(estado))
    anos.add(Number(l.data.slice(0, 4)));
  for (const chave of Object.keys(estado.ajustes)) {
    if (chave.startsWith("saldoInicial:")) anos.add(Number(chave.slice(13)));
  }
  return [...anos].filter((a) => Number.isFinite(a)).sort((a, b) => b - a);
}

export const RECADO_DA_SITUACAO: Record<Situacao, string> = {
  guardado: "Tudo sincronizado",
  enviando: "Sincronizando…",
  "sem-internet": "Sem internet — guardado no aparelho",
  erro: "Não consegui sincronizar agora",
  "sessao-vencida": "A sessão venceu — entre de novo para sincronizar",
};

export type { Tipo };

/** O estilo da tabela do Mês: "faixas" (padrão) ou "grade". */
export const CHAVE_DO_ESTILO_DA_TABELA = "estiloDaTabela";
export type EstiloDaTabela = "faixas" | "grade";
export function estiloDaTabela(estado: Estado): EstiloDaTabela {
  return estado.ajustes[CHAVE_DO_ESTILO_DA_TABELA]?.valor === "grade"
    ? "grade"
    : "faixas";
}
