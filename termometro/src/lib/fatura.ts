import { diasNoMes, montarData, partesDaData, somarDias } from "./datas";
import type { Lancamento } from "./tipos";

/**
 * A fatura do cartão de crédito.
 *
 * Comprar no crédito não tira dinheiro da conta: o dinheiro sai no vencimento
 * da fatura, de uma vez. Contar a compra no saldo de agora fazia o saldo mentir
 * duas vezes — para menos na compra e, se a fatura fosse lançada depois, para
 * menos de novo. Aqui a compra vai para a fatura do seu ciclo, e a fatura vira
 * UMA saída prevista no dia do vencimento, que o app mantém sozinho enquanto as
 * compras chegam. "Aconteceu" nessa saída é pagar a fatura.
 *
 * Duas regras de calendário, as do Nubank: compra feita **no dia do
 * fechamento** já entra na fatura seguinte (é o "melhor dia de compra"); e o
 * vencimento cai no mesmo mês do fechamento se o dia dele for depois, e no mês
 * seguinte se for antes (fecha dia 25, vence dia 5 → vence no mês que vem).
 */
export interface Cartao {
  /** Dia do mês em que a fatura fecha (1–31). */
  fechaDia: number;
  /** Dia do mês em que ela vence (1–31). */
  venceDia: number;
  /** O limite do cartão, em centavos. Opcional: sem ele não há "limite livre". */
  limiteCents?: number;
  /** O banco debita a fatura sozinho no vencimento: o app a dá por paga nesse dia. */
  debitoAutomatico?: boolean;
}

export const CHAVE_DO_CARTAO = "cartao";

const diaValido = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 31;

export function lerCartao(bruto: string | undefined): Cartao | null {
  if (!bruto) return null;
  try {
    const lido = JSON.parse(bruto) as {
      fecha?: unknown;
      vence?: unknown;
      limite?: unknown;
      debito?: unknown;
    };
    if (diaValido(lido.fecha) && diaValido(lido.vence)) {
      const limite =
        typeof lido.limite === "number" &&
        Number.isFinite(lido.limite) &&
        lido.limite > 0
          ? Math.round(lido.limite)
          : undefined;
      return {
        fechaDia: lido.fecha,
        venceDia: lido.vence,
        ...(limite ? { limiteCents: limite } : {}),
        ...(lido.debito === true ? { debitoAutomatico: true } : {}),
      };
    }
  } catch {
    // Texto malformado: é como se o cartão não estivesse cadastrado.
  }
  return null;
}

export const escreverCartao = (c: Cartao): string =>
  JSON.stringify({
    fecha: c.fechaDia,
    vence: c.venceDia,
    ...(c.limiteCents ? { limite: c.limiteCents } : {}),
    ...(c.debitoAutomatico ? { debito: true } : {}),
  });

export interface Ciclo {
  /** O mês em que a fatura fecha, "AAAA-MM": é a identidade da fatura. */
  id: string;
  fechamento: string;
  vencimento: string;
}

const somarMeses = (ano: number, mes: number, n: number) => {
  const total = ano * 12 + (mes - 1) + n;
  return { ano: Math.floor(total / 12), mes: (total % 12) + 1 };
};

const diaNoMes = (ano: number, mes: number, dia: number) =>
  montarData(ano, mes, Math.min(dia, diasNoMes(ano, mes)));

const idDoCiclo = (ano: number, mes: number) =>
  `${ano}-${String(mes).padStart(2, "0")}`;

/** De qual fatura é uma compra feita neste dia. */
export function cicloDaCompra(data: string, cartao: Cartao): Ciclo {
  const { ano, mes, dia } = partesDaData(data);
  // No dia do fechamento (ou depois), a compra é da fatura que fecha no mês seguinte.
  const fecha =
    dia >= Math.min(cartao.fechaDia, diasNoMes(ano, mes))
      ? somarMeses(ano, mes, 1)
      : { ano, mes };
  const vence =
    cartao.venceDia > cartao.fechaDia
      ? fecha
      : somarMeses(fecha.ano, fecha.mes, 1);
  return {
    id: idDoCiclo(fecha.ano, fecha.mes),
    fechamento: diaNoMes(fecha.ano, fecha.mes, cartao.fechaDia),
    vencimento: diaNoMes(vence.ano, vence.mes, cartao.venceDia),
  };
}

/**
 * O id da saída prevista de uma fatura. O banco tem um id só para todo mundo, e
 * duas pessoas fechando a fatura no mesmo mês iriam brigar pela mesma linha: a
 * de quem chegasse depois era descartada em silêncio. Cada pessoa leva o seu id
 * no meio. O dono mantém o formato de sempre, para não duplicar o que já existe.
 */
export const idDaSaidaDaFatura = (ciclo: string, usuarioId: string = "dono") =>
  usuarioId === "dono" ? `fatura-${ciclo}` : `fatura-${usuarioId}-${ciclo}`;
export const NOTA_DA_FATURA = "Fatura do cartão";

/**
 * Marca da saída que o app apagou sozinho porque a fatura ficou sem compra
 * (mudar o dia de fechamento muda as faturas). É diferente de a pessoa apagar:
 * a que ela apagou fica apagada; a que o app apagou volta quando houver compra.
 */
export const APAGADA_PELO_APP = "fatura-vazia";

/**
 * Marca (em `fixoId`) a saída prevista da fatura que a pessoa acertou à mão —
 * o valor do banco, outro dia. O app deixa de recalcular essa: o que a pessoa
 * digitou vale mais do que a soma das compras.
 */
export const FATURA_AJUSTADA = "fatura-ajustada";

/**
 * Depois de tantos dias do vencimento, uma fatura sem pagamento lançado é
 * tratada como paga: quase sempre o banco a cobrou e ninguém avisou o app, e
 * deixá-la "esperando o pagamento" para sempre enche a tela de dívidas velhas.
 */
const DIAS_ATE_CONSIDERAR_PAGA = 45;

const vivo = (l: Lancamento) => !l.apagadoEm;
export const ehCompraNoCredito = (l: Lancamento) =>
  vivo(l) && !!l.credito && l.tipo === "DIARIO" && !l.previsto;

export interface Fatura extends Ciclo {
  totalCents: number;
  compras: Lancamento[];
  /** `aberta` ainda recebe compras; `fechada` espera o pagamento; `paga` já foi. */
  estado: "aberta" | "fechada" | "paga";
}

/**
 * O valor que a pessoa acertou à mão em cada fatura (id da saída → centavos).
 * É o número do banco, e todas as telas o usam no lugar da soma das compras:
 * a Conta, a Sobra e o "Paguei a fatura" têm de falar do mesmo valor.
 */
function valoresAjustados(
  lancamentos: readonly Lancamento[],
): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const l of lancamentos) {
    if (
      vivo(l) &&
      l.previsto &&
      l.id.startsWith("fatura-") &&
      l.fixoId === FATURA_AJUSTADA
    ) {
      mapa.set(l.id, l.valorCents);
    }
  }
  return mapa;
}

/** Todas as faturas que têm compra, a mais nova primeiro. */
export function faturasDoCartao(
  lancamentos: readonly Lancamento[],
  cartao: Cartao,
  hoje: string,
  usuarioId: string = "dono",
): Fatura[] {
  const porCiclo = new Map<string, { ciclo: Ciclo; compras: Lancamento[] }>();
  for (const l of lancamentos) {
    if (!ehCompraNoCredito(l)) continue;
    const ciclo = cicloDaCompra(l.data, cartao);
    const grupo = porCiclo.get(ciclo.id);
    if (grupo) grupo.compras.push(l);
    else porCiclo.set(ciclo.id, { ciclo, compras: [l] });
  }

  const pagas = new Set(
    lancamentos
      .filter((l) => vivo(l) && !l.previsto && l.id.startsWith("fatura-"))
      .map((l) => l.id),
  );
  const ajustadas = valoresAjustados(lancamentos);

  return [...porCiclo.values()]
    .map(({ ciclo, compras }): Fatura => {
      compras.sort(
        (a, b) =>
          b.data.localeCompare(a.data) ||
          (b.criadoEm ?? "").localeCompare(a.criadoEm ?? ""),
      );
      return {
        ...ciclo,
        compras,
        // O valor que a pessoa acertou com o banco vale mais que a soma das compras.
        totalCents:
          ajustadas.get(idDaSaidaDaFatura(ciclo.id, usuarioId)) ??
          compras.reduce((t, c) => t + c.valorCents, 0),
        estado:
          pagas.has(idDaSaidaDaFatura(ciclo.id, usuarioId)) ||
          somarDias(ciclo.vencimento, DIAS_ATE_CONSIDERAR_PAGA) < hoje
            ? "paga"
            : hoje < ciclo.fechamento
              ? "aberta"
              : "fechada",
      };
    })
    .sort((a, b) => b.vencimento.localeCompare(a.vencimento));
}

/**
 * O que fazer com as saídas previstas das faturas.
 *
 * Cada fatura com compra tem uma saída prevista no vencimento, com o total.
 * Ela acompanha as compras até ser confirmada (paga) ou apagada: apagar é uma
 * decisão ("essa não vou pagar assim") e não é desfeita, como nos fixos. Uma
 * fatura que ficou sem compra leva a previsão embora.
 *
 * `existentes` traz todos os lançamentos, inclusive os apagados.
 */
export function planoDaFatura(
  existentes: readonly Lancamento[],
  cartao: Cartao,
  agora: string,
  usuarioId: string = "dono",
  /** Hoje: com ele, o app não cria previsão para um vencimento que já passou. */
  hoje?: string,
): { salvar: Lancamento[]; apagar: string[] } {
  const porId = new Map(existentes.map((l) => [l.id, l]));
  const totais = new Map<string, { ciclo: Ciclo; total: number }>();
  for (const l of existentes) {
    if (!ehCompraNoCredito(l)) continue;
    const ciclo = cicloDaCompra(l.data, cartao);
    const t = totais.get(ciclo.id) ?? { ciclo, total: 0 };
    t.total += l.valorCents;
    totais.set(ciclo.id, t);
  }

  const salvar: Lancamento[] = [];
  for (const { ciclo, total } of totais.values()) {
    const id = idDaSaidaDaFatura(ciclo.id, usuarioId);
    const atual = porId.get(id);
    if (atual && atual.apagadoEm && atual.fixoId !== APAGADA_PELO_APP) continue; // a pessoa a apagou
    if (atual && !atual.apagadoEm && !atual.previsto) continue; // já paga
    // Uma fatura que venceu antes de hoje e não tem saída escrita é uma fatura
    // velha (compra lançada com atraso, ou dia de fechamento mudado): criar a
    // previsão agora derrubaria o saldo de hoje por uma conta que já foi paga.
    const semSaida =
      !atual || (!!atual.apagadoEm && atual.fixoId === APAGADA_PELO_APP);
    if (semSaida && hoje && ciclo.vencimento < hoje) continue;
    // A pessoa acertou o valor ou o dia: não é o app que o desfaz.
    if (atual && !atual.apagadoEm && atual.fixoId === FATURA_AJUSTADA) continue;
    if (
      atual &&
      !atual.apagadoEm &&
      atual.data === ciclo.vencimento &&
      atual.valorCents === total
    ) {
      continue;
    }
    salvar.push({
      id,
      data: ciclo.vencimento,
      tipo: "SAIDA",
      valorCents: total,
      nota: NOTA_DA_FATURA,
      categoria: "fatura",
      previsto: true,
      rendaPropria: false,
      investimento: false,
      apartamento: false,
      credito: false,
      fixoId: null,
      criadoEm: atual?.criadoEm ?? agora,
      atualizadoEm: agora,
      apagadoEm: null,
    });
  }

  const apagar = existentes
    .filter((l) => {
      if (!l.id.startsWith("fatura-") || !vivo(l) || !l.previsto) return false;
      const ciclo = l.id.slice(-7); // "AAAA-MM"
      return l.id === idDaSaidaDaFatura(ciclo, usuarioId) && !totais.has(ciclo);
    })
    .map((l) => l.id);

  return { salvar, apagar };
}

/** Como uma compra nova nasce: no crédito ou no débito/Pix. Vale em todos os aparelhos. */
export const CHAVE_DO_PAGAMENTO_PADRAO = "pagamento-padrao";

/**
 * Se as compras novas já nascem no crédito.
 *
 * Sem cartão cadastrado a resposta é sempre "não": uma compra no crédito sem
 * fatura some do saldo e não aparece em lugar nenhum. Com o cartão e sem
 * escolha feita, o padrão é o crédito, que é o que quem cadastrou o cartão usa.
 */
export function nasceNoCredito(
  escolha: string | undefined,
  temCartao: boolean,
): boolean {
  if (!temCartao) return false;
  return escolha !== "debito";
}

/**
 * Quanto já foi comprado no crédito e ainda vai sair da conta depois de `data`.
 *
 * É o que separa o "Na conta" do "Livre depois da fatura". As faturas que
 * vencem até `data` não entram: a saída prevista delas já está no saldo.
 */
export function aindaNaFatura(
  faturas: readonly Fatura[],
  data: string,
): number {
  return faturas
    .filter((f) => f.estado !== "paga" && f.vencimento > data)
    .reduce((t, f) => t + f.totalCents, 0);
}

export interface DiaDeFatura {
  /** Quanto das compras no crédito já feitas ainda não saiu da conta, ao fim do dia. */
  faturaCents: number;
  /** O que resta de verdade: a conta menos a fatura em aberto. */
  livreCents: number;
}

/**
 * Dia a dia, quanto está na fatura em aberto e quanto sobra livre.
 *
 * A compra entra na fatura no dia em que é feita e sai no dia em que a fatura é
 * paga — a saída da fatura na conta, real ou prevista (por isso pagar não muda
 * o livre: a conta e a fatura caem juntas). `saldos` é o saldo da conta de cada
 * dia, em ordem; `datas` são os mesmos dias.
 */
export function faturaPorDia(
  datas: readonly string[],
  saldos: readonly number[],
  lancamentos: readonly Lancamento[],
  cartao: Cartao,
  usuarioId: string = "dono",
): DiaDeFatura[] {
  const saidas = new Map(
    lancamentos
      .filter((l) => vivo(l) && l.id.startsWith("fatura-"))
      .map((l) => [l.id, l.data]),
  );
  const ajustadas = valoresAjustados(lancamentos);
  const porCiclo = new Map<
    string,
    { ate: string; soma: number; ultima: string }
  >();
  const compras = lancamentos.filter(ehCompraNoCredito).map((c) => {
    const ciclo = cicloDaCompra(c.data, cartao);
    const id = idDaSaidaDaFatura(ciclo.id, usuarioId);
    // Sai na data da saída dela, prevista ou paga. Sem saída viva (a pessoa a
    // apagou: "já cuidei disso"), vale o vencimento — uma fatura velha nunca
    // fica devida para sempre só porque o app não viu o pagamento.
    const ate = saidas.get(id) ?? ciclo.vencimento;
    const g = porCiclo.get(id) ?? { ate, soma: 0, ultima: c.data };
    g.soma += c.valorCents;
    if (c.data > g.ultima) g.ultima = c.data;
    porCiclo.set(id, g);
    return { de: c.data, ate, valor: c.valorCents };
  });
  // A diferença entre o valor do banco e a soma das compras entra na fatura a
  // partir da última compra do ciclo, e sai junto com ela.
  for (const [id, valor] of ajustadas) {
    const g = porCiclo.get(id);
    if (g && valor !== g.soma) {
      compras.push({ de: g.ultima, ate: g.ate, valor: valor - g.soma });
    }
  }
  return datas.map((data, i) => {
    const faturaCents = compras
      .filter((c) => c.de <= data && data < c.ate)
      .reduce((t, c) => t + c.valor, 0);
    return { faturaCents, livreCents: saldos[i] - faturaCents };
  });
}

/**
 * Quanto do limite já está comprometido: tudo o que foi comprado no cartão e
 * ainda não foi pago — a fatura aberta, a fechada e as parcelas que ainda vão
 * cair. É a conta que o banco faz para dizer "limite disponível".
 */
export function limiteUsado(faturas: readonly Fatura[]): number {
  return faturas
    .filter((f) => f.estado !== "paga")
    .reduce((t, f) => t + f.totalCents, 0);
}

/** A data (AAAA-MM-DD) da última conferência com o banco, guardada em Ajustes. */
export const CHAVE_DA_CONFERENCIA = "conferencia";

export function lerConferencia(bruto: string | undefined): string | null {
  if (!bruto) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(bruto) ? bruto : null;
}

/** Quantos dias fazem desde a última conferência; `null` se nunca houve. */
export function diasSemConferir(
  ultima: string | null,
  hoje: string,
): number | null {
  if (!ultima) return null;
  const [a, m, d] = ultima.split("-").map(Number);
  const [a2, m2, d2] = hoje.split("-").map(Number);
  return Math.round(
    (Date.UTC(a2, m2 - 1, d2) - Date.UTC(a, m - 1, d)) / 86_400_000,
  );
}

/** A conferência semanal: já passou uma semana (ou nunca houve) e há fatura a conferir. */
export const DIAS_ENTRE_CONFERENCIAS = 7;

/**
 * Com débito automático, as saídas de fatura previstas cujo dia já chegou
 * estão pagas: o banco tirou o dinheiro sozinho. Devolve os ids para o app
 * confirmar, sem o "Aconteceu mesmo?" perguntar todo mês.
 */
export function faturasDebitadas(
  existentes: readonly Lancamento[],
  hoje: string,
): string[] {
  return existentes
    .filter(
      (l) =>
        vivo(l) && l.previsto && l.id.startsWith("fatura-") && l.data <= hoje,
    )
    .map((l) => l.id);
}
