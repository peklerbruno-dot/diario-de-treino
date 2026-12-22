/**
 * As cores de cada pessoa, na ordem em que entram. Todas escuras o bastante
 * para as iniciais em branco (≥ 4,5:1) e distinguíveis entre si.
 */
export const CORES = ["#1f3a8a", "#4338ca", "#be123c", "#a16207", "#7c3aed", "#0369a1", "#15803d", "#c2410c", "#a21caf", "#334155"];
export const corDoMembro = (i: number) => CORES[i % CORES.length];

/** "Ana Beatriz Souza" → "AB" */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}

/** "Ana Beatriz Souza" → "Ana" */
export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

/** Os tipos de grupo, com o desenho e a cor de cada um. */
export const TIPOS_DE_GRUPO = [
  { valor: "viagem", nome: "Viagem", emoji: "✈️", cor: "#0369a1" },
  { valor: "casa", nome: "Casa", emoji: "🏠", cor: "#a16207" },
  { valor: "casal", nome: "Casal", emoji: "❤️", cor: "#be123c" },
  { valor: "outro", nome: "Outro", emoji: "👥", cor: "#1f3a8a" },
] as const;

export const infoTipo = (t: string) =>
  t === "dupla"
    ? { valor: "dupla", nome: "Só vocês dois", emoji: "🤝", cor: "#4338ca" }
    : (TIPOS_DE_GRUPO.find((x) => x.valor === t) ?? TIPOS_DE_GRUPO[3]);
