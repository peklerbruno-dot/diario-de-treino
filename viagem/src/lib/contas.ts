/**
 * A divisão de contas — o que o Splitwise faz, sem banco e sem tela.
 *
 * Tudo aqui é função pura sobre centavos inteiros. É a única fonte dos números
 * que aparecem na aba Contas, e `contas.test.ts` tranca cada regra.
 *
 * As quatro formas de dividir são as do Splitwise:
 *   - igual        — entre quem foi marcado;
 *   - exato        — cada um digita o seu valor, e a soma tem que bater;
 *   - porcentagem  — a soma tem que dar 100%;
 *   - cotas        — "o casal conta 2, os outros 1".
 */

export type Modo = "igual" | "exato" | "porcentagem" | "cotas";
export const MODOS: { valor: Modo; nome: string; dica: string }[] = [
  { valor: "igual", nome: "Igual", dica: "Divide igualmente entre quem estiver marcado." },
  { valor: "exato", nome: "Valores", dica: "Cada um com o seu valor; a soma tem que bater." },
  { valor: "porcentagem", nome: "%", dica: "Uma porcentagem para cada; a soma tem que dar 100." },
  { valor: "cotas", nome: "Cotas", dica: "Peso de cada um: 2 paga o dobro de quem tem 1." },
];

/**
 * Reparte `total` centavos na proporção dos pesos, sem perder nem inventar um
 * centavo.
 *
 * É o método do maior resto: cada um recebe a parte inteira do que lhe cabe, e
 * os centavos que sobram vão, um a um, para quem teve a maior fração cortada.
 * R$ 100 entre três dá 33,34 + 33,33 + 33,33 — e não 33,33 × 3 = 99,99.
 * Empate no resto vai para quem vem primeiro na lista, para o resultado não
 * mudar de uma tela para outra.
 */
export function repartir(total: number, pesos: number[]): number[] {
  const soma = pesos.reduce((a, b) => a + b, 0);
  if (pesos.length === 0 || soma <= 0) return pesos.map(() => 0);

  const sinal = total < 0 ? -1 : 1;
  const absoluto = Math.abs(total);
  const exatas = pesos.map((p) => (absoluto * p) / soma);
  const partes = exatas.map(Math.floor);
  let sobra = absoluto - partes.reduce((a, b) => a + b, 0);

  const porResto = exatas
    .map((e, i) => ({ i, resto: e - Math.floor(e) }))
    .filter(({ i }) => pesos[i] > 0)
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (let k = 0; sobra > 0 && porResto.length > 0; k = (k + 1) % porResto.length, sobra--) {
    partes[porResto[k].i] += 1;
  }
  return partes.map((p) => p * sinal);
}

export type Entrada = { membroId: string; valor: number };
export type Parte = { membroId: string; valor: number; peso: number };

export class ErroDeDivisao extends Error {}

/**
 * O que cabe a cada um numa despesa de `total` centavos.
 *
 * `entradas` depende do modo: em "igual" o valor é ignorado (conta só quem
 * está na lista); em "exato" é o valor em centavos; em "porcentagem" é a
 * porcentagem (33.33); em "cotas", o peso.
 */
export function dividir(modo: Modo, total: number, entradas: Entrada[]): Parte[] {
  if (!Number.isInteger(total) || total <= 0) throw new ErroDeDivisao("O valor precisa ser maior que zero.");

  const ativas =
    modo === "igual" ? entradas : entradas.filter((e) => Number.isFinite(e.valor) && e.valor > 0);
  if (ativas.length === 0) throw new ErroDeDivisao("Marque pelo menos uma pessoa na divisão.");
  if (new Set(ativas.map((e) => e.membroId)).size !== ativas.length) {
    throw new ErroDeDivisao("A mesma pessoa aparece duas vezes na divisão.");
  }

  if (modo === "exato") {
    const soma = ativas.reduce((a, e) => a + e.valor, 0);
    if (soma !== total) {
      const diferenca = total - soma;
      throw new ErroDeDivisao(
        diferenca > 0
          ? `Faltam ${(diferenca / 100).toFixed(2).replace(".", ",")} para fechar o total.`
          : `Passou ${(-diferenca / 100).toFixed(2).replace(".", ",")} do total.`,
      );
    }
    return ativas.map((e) => ({ membroId: e.membroId, valor: e.valor, peso: e.valor }));
  }

  if (modo === "porcentagem") {
    const soma = ativas.reduce((a, e) => a + e.valor, 0);
    if (Math.abs(soma - 100) > 0.011) {
      throw new ErroDeDivisao(`As porcentagens somam ${soma.toLocaleString("pt-BR")}%, e não 100%.`);
    }
  }

  const pesos = modo === "igual" ? ativas.map(() => 1) : ativas.map((e) => e.valor);
  const valores = repartir(total, pesos);
  return ativas.map((e, i) => ({ membroId: e.membroId, valor: valores[i], peso: pesos[i] }));
}

/** Confere os pagadores: cada um com valor positivo, somando o total. */
export function conferirPagadores(total: number, pagadores: Entrada[]): Entrada[] {
  const ativos = pagadores.filter((p) => p.valor > 0);
  if (ativos.length === 0) throw new ErroDeDivisao("Diga quem pagou.");
  const soma = ativos.reduce((a, p) => a + p.valor, 0);
  if (soma !== total) {
    throw new ErroDeDivisao("O que cada um pagou precisa somar o valor da despesa.");
  }
  return ativos;
}

// ---------------------------------------------------------------------------
// Saldos
// ---------------------------------------------------------------------------

export type DespesaParaSaldo = {
  valor: number;
  cambio: number;
  pagadores: Entrada[];
  partes: Entrada[];
};
export type PagamentoParaSaldo = { deId: string; paraId: string; valor: number };

/**
 * A despesa passada para a moeda base, com cada pagador e cada parte já
 * convertidos — e somando exatamente o total convertido.
 *
 * Converter cada linha separadamente e arredondar deixaria a soma dos
 * pagadores diferente da soma das partes por um centavo, e esse centavo
 * apareceria como uma dívida fantasma. Então converte-se o total uma vez, e
 * reparte-se o total convertido na proporção original.
 */
export function naBase(d: DespesaParaSaldo) {
  const total = Math.round(d.valor * d.cambio);
  const pagos = repartir(total, d.pagadores.map((p) => p.valor));
  const devidos = repartir(total, d.partes.map((p) => p.valor));
  return {
    total,
    pagadores: d.pagadores.map((p, i) => ({ membroId: p.membroId, valor: pagos[i] })),
    partes: d.partes.map((p, i) => ({ membroId: p.membroId, valor: devidos[i] })),
  };
}

export type Saldo = {
  membroId: string;
  /** Quanto pagou de despesas, na moeda base. */
  pagou: number;
  /** Quanto consumiu — a soma das partes dele. */
  consumiu: number;
  /** Pagamentos feitos a outros para acertar, menos os recebidos. */
  acertou: number;
  /** Positivo: tem a receber. Negativo: deve. */
  liquido: number;
};

export function saldos(
  membros: string[],
  despesas: DespesaParaSaldo[],
  pagamentos: PagamentoParaSaldo[],
): Saldo[] {
  const mapa = new Map<string, Saldo>(
    membros.map((id) => [id, { membroId: id, pagou: 0, consumiu: 0, acertou: 0, liquido: 0 }]),
  );
  const de = (id: string) => {
    let s = mapa.get(id);
    if (!s) mapa.set(id, (s = { membroId: id, pagou: 0, consumiu: 0, acertou: 0, liquido: 0 }));
    return s;
  };

  for (const d of despesas) {
    const b = naBase(d);
    for (const p of b.pagadores) de(p.membroId).pagou += p.valor;
    for (const p of b.partes) de(p.membroId).consumiu += p.valor;
  }
  for (const p of pagamentos) {
    de(p.deId).acertou += p.valor;
    de(p.paraId).acertou -= p.valor;
  }
  for (const s of mapa.values()) s.liquido = s.pagou - s.consumiu + s.acertou;
  return [...mapa.values()];
}

export type Transferencia = { deId: string; paraId: string; valor: number };

/**
 * "Simplificar dívidas", como o Splitwise chama: o menor punhado de Pix que
 * zera todo mundo.
 *
 * Se a Ana deve 50 ao Bruno e o Bruno deve 50 ao Caio, a Ana paga direto ao
 * Caio e o Bruno não mexe em nada. O jeito: quem mais deve paga a quem mais tem
 * a receber, o quanto der, e repete. Não é garantidamente o mínimo absoluto
 * (esse problema é difícil de verdade), mas nunca passa de n − 1 transferências
 * e, para um grupo de amigos, bate com o que se faria de cabeça.
 */
export function simplificar(lista: Pick<Saldo, "membroId" | "liquido">[]): Transferencia[] {
  const credores = lista
    .filter((s) => s.liquido > 0)
    .map((s) => ({ id: s.membroId, v: s.liquido }));
  const devedores = lista
    .filter((s) => s.liquido < 0)
    .map((s) => ({ id: s.membroId, v: -s.liquido }));

  const ordenar = (xs: { id: string; v: number }[]) =>
    xs.sort((a, b) => b.v - a.v || a.id.localeCompare(b.id));

  const saida: Transferencia[] = [];
  ordenar(credores);
  ordenar(devedores);
  while (credores.length && devedores.length) {
    const c = credores[0];
    const d = devedores[0];
    const v = Math.min(c.v, d.v);
    saida.push({ deId: d.id, paraId: c.id, valor: v });
    c.v -= v;
    d.v -= v;
    if (c.v === 0) credores.shift();
    if (d.v === 0) devedores.shift();
    ordenar(credores);
    ordenar(devedores);
  }
  return saida;
}

/**
 * Sem simplificar: quem deve a quem, par a par, pelo que cada despesa diz.
 * Em cada despesa, cada um que consumiu deve a cada pagador na proporção do
 * que este pagou. No fim, as dívidas de mão dupla entre dois se compensam.
 */
export function dividasPorPar(
  despesas: DespesaParaSaldo[],
  pagamentos: PagamentoParaSaldo[],
): Transferencia[] {
  const devido = new Map<string, number>(); // "de|para" → centavos
  const somar = (deId: string, paraId: string, v: number) => {
    if (deId === paraId || v === 0) return;
    const [a, b] = deId < paraId ? [deId, paraId] : [paraId, deId];
    const chave = `${a}|${b}`;
    devido.set(chave, (devido.get(chave) ?? 0) + (deId === a ? v : -v));
  };

  for (const d of despesas) {
    const b = naBase(d);
    // Reparte pelo que ainda falta cobrir de cada pagador: assim, com vários
    // pagadores, os centavos fecham dos dois lados — cada um deve exatamente a
    // sua parte e cada pagador recebe exatamente o que pagou.
    const falta = b.pagadores.map((p) => p.valor);
    for (const parte of b.partes) {
      if (parte.valor === 0) continue;
      const fatias = repartir(parte.valor, falta);
      b.pagadores.forEach((p, i) => {
        falta[i] -= fatias[i];
        somar(parte.membroId, p.membroId, fatias[i]);
      });
    }
  }
  for (const p of pagamentos) somar(p.paraId, p.deId, p.valor);

  const saida: Transferencia[] = [];
  for (const [chave, v] of devido) {
    const [a, b] = chave.split("|");
    if (v > 0) saida.push({ deId: a, paraId: b, valor: v });
    else if (v < 0) saida.push({ deId: b, paraId: a, valor: -v });
  }
  return saida.sort((x, y) => y.valor - x.valor);
}

/**
 * Uma despesa que um pagou inteira e só outro consumiu costuma ser, na
 * verdade, alguém pagando o que devia. Devolve quem pagou quem, ou nulo.
 */
export function pagamentoDisfarcado(d: Pick<DespesaParaSaldo, "pagadores" | "partes">): { deId: string; paraId: string } | null {
  const partes = d.partes.filter((p) => p.valor > 0);
  if (d.pagadores.length !== 1 || partes.length !== 1) return null;
  const deId = d.pagadores[0].membroId;
  const paraId = partes[0].membroId;
  return deId === paraId ? null : { deId, paraId };
}

/**
 * O pagamento passa do que a pessoa tem a receber do grupo? Devolve quanto ela
 * tinha a receber e quanto passa a dever, ou nulo se cabe. Até 1 real não conta:
 * é arredondamento de quem pagou em outra moeda ou mandou o valor redondo.
 */
export function pagamentoAMais(saldoDeQuemRecebe: number, valor: number): { aReceber: number; ficaDevendo: number } | null {
  const ficaDevendo = valor - saldoDeQuemRecebe;
  if (valor <= 0 || valor - Math.max(0, saldoDeQuemRecebe) <= 100) return null;
  return { aReceber: Math.max(0, saldoDeQuemRecebe), ficaDevendo };
}

/** Um pedaço da dívida entre dois: a despesa (ou o acerto) de onde ele veio. */
export type Origem = { tipo: "despesa" | "acerto"; indice: number; valor: number };

/**
 * De onde vem a dívida de `deId` com `paraId`: cada despesa e cada acerto
 * entre os dois, com sinal (positivo aumenta a dívida, negativo abate).
 * Usa a mesma conta de `dividasPorPar`, então a soma é exatamente o que ela dá.
 */
export function origensDoPar(
  deId: string,
  paraId: string,
  despesas: DespesaParaSaldo[],
  pagamentos: PagamentoParaSaldo[],
): Origem[] {
  const saida: Origem[] = [];
  despesas.forEach((d, indice) => {
    const valor = dividasPorPar([d], []).reduce(
      (a, t) => a + (t.deId === deId && t.paraId === paraId ? t.valor : t.deId === paraId && t.paraId === deId ? -t.valor : 0),
      0,
    );
    if (valor !== 0) saida.push({ tipo: "despesa", indice, valor });
  });
  pagamentos.forEach((p, indice) => {
    if (p.deId === deId && p.paraId === paraId) saida.push({ tipo: "acerto", indice, valor: -p.valor });
    else if (p.deId === paraId && p.paraId === deId) saida.push({ tipo: "acerto", indice, valor: p.valor });
  });
  return saida;
}

/**
 * As categorias, com as palavras que as denunciam na descrição — é o que faz
 * "Uber aeroporto" já nascer como transporte. As chaves antigas (comida,
 * bebida, mercado, transporte, hospedagem, passeio, compras, outro) ficam:
 * são as que estão nas despesas já lançadas.
 */
export const CATEGORIAS_DE_DESPESA = [
  { valor: "comida", nome: "Restaurante", emoji: "🍽️", palavras: ["jantar", "almoço", "almoco", "restaurante", "taco", "pizza", "lanche", "café da manhã", "brunch", "comida", "ifood", "rappi", "hamburguer", "sushi", "padaria"] },
  { valor: "bebida", nome: "Bar e balada", emoji: "🍹", palavras: ["bar", "cerveja", "drink", "balada", "mezcal", "tequila", "vinho", "chopp", "festa"] },
  { valor: "mercado", nome: "Mercado", emoji: "🛒", palavras: ["mercado", "supermercado", "oxxo", "feira", "hortifruti", "atacad", "carrefour", "walmart", "pão de açúcar"] },
  { valor: "transporte", nome: "Transporte", emoji: "🚕", palavras: ["uber", "99", "táxi", "taxi", "metrô", "metro", "ônibus", "onibus", "passagem", "voo", "avião", "trem", "pedágio", "pedagio", "estacionamento", "didi", "cabify"] },
  { valor: "combustivel", nome: "Combustível", emoji: "⛽", palavras: ["gasolina", "combustível", "combustivel", "posto", "etanol", "diesel"] },
  { valor: "hospedagem", nome: "Hospedagem", emoji: "🏨", palavras: ["hotel", "airbnb", "hostel", "pousada", "booking", "hospedagem"] },
  { valor: "aluguel", nome: "Aluguel", emoji: "🏠", palavras: ["aluguel", "condomínio", "condominio", "iptu"] },
  { valor: "contas", nome: "Contas da casa", emoji: "💡", palavras: ["luz", "água", "agua", "internet", "gás", "gas", "energia", "enel", "sabesp", "net", "vivo", "claro", "streaming", "netflix", "spotify"] },
  { valor: "passeio", nome: "Passeio e ingresso", emoji: "🎟️", palavras: ["ingresso", "passeio", "museu", "show", "cinema", "tour", "parque", "entrada"] },
  { valor: "compras", nome: "Compras", emoji: "🛍️", palavras: ["compra", "roupa", "loja", "lembrancinha", "souvenir", "farmácia"] },
  { valor: "presente", nome: "Presente", emoji: "🎁", palavras: ["presente", "vaquinha", "aniversário", "aniversario"] },
  { valor: "saude", nome: "Saúde", emoji: "💊", palavras: ["remédio", "remedio", "médico", "medico", "seguro viagem", "consulta", "hospital"] },
  { valor: "outro", nome: "Outro", emoji: "💸", palavras: [] },
] as const;

export const infoCategoriaDeDespesa = (c: string) =>
  CATEGORIAS_DE_DESPESA.find((x) => x.valor === c) ?? CATEGORIAS_DE_DESPESA[CATEGORIAS_DE_DESPESA.length - 1];

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** O palpite de categoria pela descrição. Palavra inteira, sem acento; nada encontrado → null. */
export function adivinharCategoria(descricao: string): string | null {
  const texto = ` ${semAcento(descricao).replace(/[^a-z0-9 ]/g, " ")} `;
  for (const c of CATEGORIAS_DE_DESPESA) {
    for (const p of c.palavras) {
      const alvo = semAcento(p);
      if (alvo.length <= 3 ? texto.includes(` ${alvo} `) : texto.includes(alvo)) return c.valor;
    }
  }
  return null;
}

/**
 * O efeito de uma despesa sobre cada um, na moeda base: quanto pagou menos
 * quanto lhe cabia. Positivo = emprestou; negativo = pegou emprestado.
 * É o "você emprestou R$ 40" / "você deve R$ 40" da lista de despesas.
 */
export function efeitos(d: DespesaParaSaldo): Record<string, number> {
  const b = naBase(d);
  const saida: Record<string, number> = {};
  for (const p of b.pagadores) saida[p.membroId] = (saida[p.membroId] ?? 0) + p.valor;
  for (const p of b.partes) saida[p.membroId] = (saida[p.membroId] ?? 0) - p.valor;
  return saida;
}
