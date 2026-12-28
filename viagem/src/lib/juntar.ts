import "server-only";
import { bd } from "./bd";
import { cifrar, decifrar } from "./cifra";

/**
 * Juntar duas pessoas de um grupo que são a mesma — o "Bruno" que a
 * importação criou e a conta "BP" do próprio Bruno, por exemplo. Tudo que
 * estava no nome de `deId` (que não pode ter conta) passa para `paraId`:
 * o que pagou, o que lhe cabia, os acertos, comentários, quem lançou, as
 * despesas que se repetem. Quando as duas estavam na mesma despesa, os
 * valores se somam. Um acerto de uma para a outra deixa de fazer sentido e
 * sai. No fim, `deId` sai do grupo.
 */
export async function juntarMembros(grupoId: string, deId: string, paraId: string): Promise<void> {
  await bd.$transaction(async (tx) => {
    for (const l of await tx.pagadorDespesa.findMany({ where: { membroId: deId, despesa: { grupoId } } })) {
      const chave = { despesaId_membroId: { despesaId: l.despesaId, membroId: paraId } };
      const ja = await tx.pagadorDespesa.findUnique({ where: chave });
      if (ja) await tx.pagadorDespesa.update({ where: chave, data: { valor: ja.valor + l.valor } });
      else await tx.pagadorDespesa.create({ data: { despesaId: l.despesaId, membroId: paraId, valor: l.valor } });
      await tx.pagadorDespesa.delete({ where: { despesaId_membroId: { despesaId: l.despesaId, membroId: deId } } });
    }
    for (const l of await tx.parteDespesa.findMany({ where: { membroId: deId, despesa: { grupoId } } })) {
      const chave = { despesaId_membroId: { despesaId: l.despesaId, membroId: paraId } };
      const ja = await tx.parteDespesa.findUnique({ where: chave });
      if (ja) await tx.parteDespesa.update({ where: chave, data: { valor: ja.valor + l.valor, peso: ja.peso + l.peso } });
      else await tx.parteDespesa.create({ data: { despesaId: l.despesaId, membroId: paraId, valor: l.valor, peso: l.peso } });
      await tx.parteDespesa.delete({ where: { despesaId_membroId: { despesaId: l.despesaId, membroId: deId } } });
    }
    // Acertos entre as duas viram acerto de alguém consigo mesmo: saem.
    await tx.pagamento.deleteMany({ where: { grupoId, OR: [{ deId, paraId }, { deId: paraId, paraId: deId }] } });
    await tx.pagamento.updateMany({ where: { grupoId, deId }, data: { deId: paraId } });
    await tx.pagamento.updateMany({ where: { grupoId, paraId: deId }, data: { paraId } });
    await tx.despesa.updateMany({ where: { grupoId, criadoPorId: deId }, data: { criadoPorId: paraId } });
    await tx.comentario.updateMany({ where: { membroId: deId, despesa: { grupoId } }, data: { membroId: paraId } });
    await tx.atividade.updateMany({ where: { grupoId, autorId: deId }, data: { autorId: paraId } });

    // As despesas que se repetem guardam os ids no formulário salvo.
    const recorrencias = await tx.recorrencia.findMany({ where: { grupoId } });
    for (const r of recorrencias) {
      const texto = JSON.stringify(r.campos);
      if (!texto.includes(deId)) continue;
      await tx.recorrencia.update({ where: { id: r.id }, data: { campos: JSON.parse(texto.split(deId).join(paraId)) } });
    }
    const sorteio = await tx.amigoOculto.findUnique({ where: { grupoId }, include: { pares: true } });
    if (sorteio?.pares.some((p) => p.membroId === deId)) {
      if (sorteio.pares.some((p) => p.membroId === paraId)) {
        // As duas estavam no amigo oculto: o sorteio contava alguém duas vezes.
        await tx.amigoOculto.delete({ where: { id: sorteio.id } });
      } else {
        for (const p of sorteio.pares) {
          if (p.membroId !== deId && decifrar("amigo-oculto", p.tirou) !== deId) continue;
          await tx.parAmigoOculto.update({
            where: { amigoOcultoId_membroId: { amigoOcultoId: sorteio.id, membroId: p.membroId } },
            data: p.membroId === deId ? { membroId: paraId } : { tirou: cifrar("amigo-oculto", paraId) },
          });
        }
      }
    }
    await tx.membro.update({ where: { id: deId }, data: { saiuEm: new Date(), admin: false } });
  });
}
