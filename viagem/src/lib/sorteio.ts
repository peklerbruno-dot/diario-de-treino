/**
 * Amigo oculto: embaralha até ninguém ter tirado a si mesmo. Recomeçar do zero
 * (em vez de consertar o que saiu errado) deixa todo resultado igualmente
 * provável. Em média, sai em menos de três tentativas.
 *
 * `inteiro(n)` devolve um número de 0 a n-1; no app, vem do `node:crypto`.
 */
export const MINIMO_NO_SORTEIO = 3;

export function sortear(ids: string[], inteiro: (n: number) => number): Map<string, string> {
  if (new Set(ids).size !== ids.length || ids.length < MINIMO_NO_SORTEIO) throw new Error("Sorteio precisa de pelo menos 3 pessoas diferentes.");
  for (;;) {
    const tirados = [...ids];
    for (let i = tirados.length - 1; i > 0; i--) {
      const j = inteiro(i + 1);
      [tirados[i], tirados[j]] = [tirados[j], tirados[i]];
    }
    if (tirados.every((t, i) => t !== ids[i])) return new Map(ids.map((id, i) => [id, tirados[i]]));
  }
}
