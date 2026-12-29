/**
 * Grupos que somam os saldos: a mesma turma divide a viagem num grupo e a casa
 * em outro, mas quer um acerto só. Para isso é preciso saber quem de um grupo
 * é quem no outro.
 */

export type MembroParaCasar = { id: string; nome: string; pessoaId: string | null; saiu: boolean };

const chaveDoNome = (nome: string) => nome.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

/**
 * Junta os membros que são a mesma pessoa. A conta decide; quem não tem conta
 * num dos grupos é reconhecido pelo nome, se só houver um com aquele nome em
 * cada grupo. Duas contas diferentes nunca viram uma pessoa só.
 *
 * Devolve uma lista por pessoa, com os membros na ordem dos grupos.
 */
export function casarMembros<M extends MembroParaCasar>(grupos: M[][]): M[][] {
  const pessoas: M[][] = [];
  for (const membros of grupos) {
    const daqui: { m: M; p: M[] | undefined }[] = membros.map((m) => ({
      m,
      p: m.pessoaId ? pessoas.find((p) => p.some((x) => x.pessoaId === m.pessoaId)) : undefined,
    }));
    for (const x of daqui) {
      if (x.p || x.m.saiu) continue;
      const nome = chaveDoNome(x.m.nome);
      const iguais = (lista: M[]) => lista.some((y) => !y.saiu && chaveDoNome(y.nome) === nome);
      if (membros.filter((y) => iguais([y])).length > 1) continue;
      const achados = pessoas.filter(iguais);
      if (achados.length !== 1) continue;
      const [p] = achados;
      if (daqui.some((y) => y.p === p)) continue;
      if (x.m.pessoaId && p.some((y) => y.pessoaId)) continue;
      x.p = p;
    }
    for (const { m, p } of daqui) {
      if (p) p.push(m);
      else pessoas.push([m]);
    }
  }
  return pessoas;
}
