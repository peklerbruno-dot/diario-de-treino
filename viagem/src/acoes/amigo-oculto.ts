"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { registrar } from "@/lib/atividade";
import { exigirMembro } from "@/lib/auth";
import { bd } from "@/lib/bd";
import { cifrar, decifrar } from "@/lib/cifra";
import { primeiroNome } from "@/lib/cores";
import { ehData } from "@/lib/datas";
import { valoresDigitados, type ComValores } from "@/lib/formulario";
import { novoId } from "@/lib/ids";
import { MINIMO_NO_SORTEIO, sortear } from "@/lib/sorteio";

const texto = (d: FormData, campo: string) => String(d.get(campo) ?? "").trim();

/** Sorteia o amigo oculto do grupo. Com `refazer`, troca o sorteio anterior. */
export async function sortearAmigoOculto(_: ComValores, dados: FormData): Promise<ComValores> {
  const grupoId = texto(dados, "grupoId");
  const { eu, grupo } = await exigirMembro(grupoId);
  const recusar = (erro: string) => ({ erro, valores: valoresDigitados(dados) });
  const data = texto(dados, "data");
  if (data && !ehData(data)) return recusar("Data inválida.");

  const pedidos = dados.getAll("quem").map(String);
  const dentro = await bd.membro.findMany({ where: { grupoId, saiuEm: null, id: { in: pedidos } }, select: { id: true } });
  if (dentro.length !== new Set(pedidos).size) return recusar("Alguém saiu do grupo. Confira a lista.");
  if (dentro.length < MINIMO_NO_SORTEIO) return recusar(`Marque pelo menos ${MINIMO_NO_SORTEIO} pessoas.`);

  const refazer = texto(dados, "refazer");
  const antes = await bd.amigoOculto.findUnique({ where: { grupoId } });
  if ((antes?.id ?? "") !== refazer) return recusar("Alguém acabou de sortear. Volte e abra de novo.");
  if (antes && antes.criadoPorId !== eu.id && !eu.admin) return recusar("Só quem sorteou ou administra o grupo sorteia de novo.");

  const pares = sortear(dentro.map((m) => m.id), (n) => randomInt(n));
  try {
    await bd.$transaction([
      ...(antes ? [bd.amigoOculto.delete({ where: { id: antes.id } })] : []),
      bd.amigoOculto.create({
        data: {
          id: novoId(),
          grupoId,
          limite: texto(dados, "limite").slice(0, 60),
          data: data || null,
          criadoPorId: eu.id,
          pares: { create: [...pares].map(([membroId, tirado]) => ({ membroId, tirou: cifrar("amigo-oculto", tirado) })) },
        },
      }),
    ]);
  } catch (e) {
    // Dois toques ao mesmo tempo: só um sorteio vale.
    if (e instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2025"].includes(e.code)) return recusar("Alguém acabou de sortear. Volte e abra de novo.");
    throw e;
  }
  await registrar({
    grupoId,
    autorId: eu.id,
    tipo: "sorteio",
    texto: `${primeiroNome(eu.nome)} sorteou o amigo oculto${antes ? " de novo. O anterior não vale mais" : ""}`,
    envolvidos: [...pares.keys()],
    aviso: {
      titulo: "🎁 Amigo oculto",
      url: `/g/${grupoId}/amigo-oculto`,
      corpo: antes ? `Sortearam de novo em ${grupo.nome}: o anterior não vale mais. Toque para ver quem você tirou.` : `Saiu o sorteio de ${grupo.nome}! Toque para ver quem você tirou.`,
    },
  });
  revalidatePath(`/g/${grupoId}`, "layout");
  redirect(`/g/${grupoId}/amigo-oculto`);
}

/**
 * Quem eu tirei. É a única saída do resultado: ele não vai em página nenhuma,
 * para não ficar no HTML nem no que o celular guarda para abrir sem internet.
 */
export async function verQuemTirei(grupoId: string): Promise<{ erro?: string; nome?: string; cor?: string; foto?: string }> {
  const { eu } = await exigirMembro(grupoId);
  const par = await bd.parAmigoOculto.findFirst({ where: { membroId: eu.id, amigoOculto: { grupoId } } });
  if (!par) return { erro: "Você não está nesse sorteio." };
  const id = decifrar("amigo-oculto", par.tirou);
  const m = id && (await bd.membro.findFirst({ where: { id, grupoId }, include: { pessoa: { select: { foto: true } } } }));
  if (!m) return { erro: "Não consegui abrir o resultado. Peça para sortear de novo." };
  if (!par.vistoEm) await bd.parAmigoOculto.updateMany({ where: { amigoOcultoId: par.amigoOcultoId, membroId: eu.id }, data: { vistoEm: new Date() } });
  return { nome: m.nome, cor: m.cor, foto: m.pessoa?.foto ?? "" };
}

export async function cancelarAmigoOculto(dados: FormData): Promise<void> {
  const grupoId = texto(dados, "grupoId");
  const { eu } = await exigirMembro(grupoId);
  const s = await bd.amigoOculto.findFirst({ where: { grupoId, id: texto(dados, "sorteioId") }, include: { pares: { select: { membroId: true } } } });
  if (s && (s.criadoPorId === eu.id || eu.admin)) {
    const { count } = await bd.amigoOculto.deleteMany({ where: { id: s.id } });
    if (count) await registrar({ grupoId, autorId: eu.id, tipo: "sorteio", texto: `${primeiroNome(eu.nome)} cancelou o amigo oculto`, envolvidos: s.pares.map((p) => p.membroId) });
  }
  revalidatePath(`/g/${grupoId}`, "layout");
  redirect(`/g/${grupoId}/amigo-oculto`);
}
