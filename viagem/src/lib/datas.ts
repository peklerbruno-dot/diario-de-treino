/**
 * Datas como texto "AAAA-MM-DD" — ver o topo do schema. Toda conta de dias
 * é feita ao meio-dia UTC, que é longe o bastante da meia-noite para nenhum
 * fuso empurrar a data para o dia vizinho.
 */

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const ehData = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(meioDia(s).getTime());

const meioDia = (s: string) => new Date(`${s}T12:00:00Z`);
const paraTexto = (d: Date) => d.toISOString().slice(0, 10);

export function somarDias(s: string, n: number): string {
  const d = meioDia(s);
  d.setUTCDate(d.getUTCDate() + n);
  return paraTexto(d);
}

/** Todos os dias de `inicio` a `fim`, inclusive. Com teto, para uma data errada não gerar mil dias. */
export function diasEntre(inicio: string, fim: string, teto = 120): string[] {
  if (!ehData(inicio) || !ehData(fim) || fim < inicio) return ehData(inicio) ? [inicio] : [];
  const saida: string[] = [];
  for (let d = inicio; d <= fim && saida.length < teto; d = somarDias(d, 1)) saida.push(d);
  return saida;
}

export const diferencaEmDias = (de: string, ate: string) =>
  Math.round((meioDia(ate).getTime() - meioDia(de).getTime()) / 86_400_000);

/** "sexta, 4 de dezembro" */
export function porExtenso(s: string): string {
  const d = meioDia(s);
  return `${DIAS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

/** "sex 4 dez" */
export function curta(s: string): string {
  const d = meioDia(s);
  return `${DIAS_CURTOS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES_CURTOS[d.getUTCMonth()]}`;
}

/** "4 a 18 de dezembro de 2026", "28 de dezembro a 3 de janeiro de 2027" */
export function periodo(inicio: string, fim: string): string {
  const a = meioDia(inicio);
  const b = meioDia(fim);
  const mesmoAno = a.getUTCFullYear() === b.getUTCFullYear();
  const mesmoMes = mesmoAno && a.getUTCMonth() === b.getUTCMonth();
  if (mesmoMes) return `${a.getUTCDate()} a ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]} de ${b.getUTCFullYear()}`;
  const ini = `${a.getUTCDate()} de ${MESES[a.getUTCMonth()]}${mesmoAno ? "" : ` de ${a.getUTCFullYear()}`}`;
  return `${ini} a ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]} de ${b.getUTCFullYear()}`;
}

/** Hoje, no fuso do grupo. O padrão é o de São Paulo (`FUSO` muda). */
export function hoje(fuso = process.env.FUSO || "America/Sao_Paulo"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const ehHora = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Soma meses mantendo o dia — e, se o mês não tiver esse dia, cai no último: 31/jan + 1 = 28/fev. */
export function somarMeses(s: string, n: number, diaDesejado?: number): string {
  const [a, m, d] = s.split("-").map(Number);
  const dia = diaDesejado ?? d;
  const total = a * 12 + (m - 1) + n;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

/** "dezembro de 2026", a partir de "2026-12-05" ou "2026-12". */
export function mesPorExtenso(s: string): string {
  const [a, m] = s.split("-").map(Number);
  return `${MESES[m - 1]} de ${a}`;
}

/** "5 dez", para a etiqueta de data das listas. */
export function diaEMes(s: string): { dia: string; mes: string } {
  const d = meioDia(s);
  return { dia: String(d.getUTCDate()), mes: MESES_CURTOS[d.getUTCMonth()] };
}

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias", "12 de dez". */
export function haQuanto(instante: Date, agora = new Date()): string {
  const s = Math.round((agora.getTime() - instante.getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const dias = Math.floor(s / 86400);
  if (dias === 1) return "ontem";
  if (dias < 7) return `há ${dias} dias`;
  return `${instante.getUTCDate()} de ${MESES_CURTOS[instante.getUTCMonth()]}`;
}
