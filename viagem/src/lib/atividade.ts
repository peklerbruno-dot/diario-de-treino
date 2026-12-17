import "server-only";
import { bd } from "./bd";
import { novoId } from "./ids";
import { avisarPessoas, avisosLigados, type Aviso } from "./avisos";
import { formatar } from "./dinheiro";

/**
 * Tudo que muda o saldo de alguém (ou a conversa sobre ele) passa por aqui:
 * vira uma linha na aba Atividade e um aviso no celular de quem está
 * envolvido — menos de quem fez.
 *
 * O aviso é pessoal: cada um recebe a sua parte ("sua parte: R$ 40" ou "você
 * vai receber R$ 80"), não um texto genérico.
 */
export async function registrar(a: {
  grupoId: string;
  autorId: string | null;
  tipo: string;
  texto: string;
  envolvidos: string[];
  efeitos?: Record<string, number>;
  despesaId?: string;
  pagamentoId?: string;
  /** Título e destino do aviso. Sem isto, não há aviso. */
  aviso?: { titulo: string; url: string; corpo?: string };
  /** Quem recebe o aviso: os envolvidos (padrão) ou todo o grupo. */
  avisar?: "envolvidos" | "todos";
  moeda?: string;
}): Promise<void> {
  await bd.atividade.create({
    data: {
      id: novoId(),
      grupoId: a.grupoId,
      autorId: a.autorId,
      tipo: a.tipo,
      texto: a.texto.slice(0, 300),
      envolvidos: [...new Set(a.envolvidos)],
      efeitos: a.efeitos ?? {},
      despesaId: a.despesaId,
      pagamentoId: a.pagamentoId,
    },
  });
  if (!a.aviso || !avisosLigados()) return;

  const destinatarios = await bd.membro.findMany({
    where: {
      grupoId: a.grupoId,
      saiuEm: null,
      pessoaId: { not: null },
      ...(a.avisar === "todos" ? {} : { id: { in: a.envolvidos } }),
    },
    select: { id: true, pessoaId: true },
  });
  await Promise.allSettled(
    destinatarios
      .filter((m) => m.id !== a.autorId)
      .map((m) => {
        const efeito = a.efeitos?.[m.id] ?? 0;
        const sua =
          a.moeda && efeito > 0
            ? `Você vai receber ${formatar(efeito, a.moeda)}.`
            : a.moeda && efeito < 0
              ? `Sua parte: ${formatar(-efeito, a.moeda)}.`
              : "";
        const aviso: Aviso = {
          titulo: a.aviso!.titulo,
          corpo: [a.aviso!.corpo ?? a.texto, sua].filter(Boolean).join(" "),
          url: a.aviso!.url,
          marca: a.despesaId ? `despesa-${a.despesaId}` : undefined,
        };
        return avisarPessoas([m.pessoaId!], aviso);
      }),
  );
}
