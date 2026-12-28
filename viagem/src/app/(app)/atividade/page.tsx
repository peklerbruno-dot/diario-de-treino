import Link from "next/link";
import { bd } from "@/lib/bd";
import { exigirPessoa } from "@/lib/auth";
import { formatar } from "@/lib/dinheiro";
import { haQuanto } from "@/lib/datas";
import { infoTipo } from "@/lib/cores";
import { Avatar, Cabecalho, Pagina, Selo, Vazio } from "@/componentes/pecas";

export const metadata = { title: "Atividade" };

const ICONE: Record<string, string> = {
  despesa_nova: "🧾",
  despesa_editada: "✏️",
  despesa_apagada: "🗑️",
  despesa_restaurada: "↩️",
  acerto: "🤝",
  acerto_apagado: "↩️",
  comentario: "💬",
  entrou: "👋",
  lembrete: "🔔",
  importacao: "📥",
  sorteio: "🎁",
};

/** O histórico de todos os meus grupos, do mais novo para o mais velho. Abrir zera o contador. */
export default async function Atividade() {
  const pessoa = await exigirPessoa();
  const meus = await bd.membro.findMany({ where: { pessoaId: pessoa.id, saiuEm: null }, include: { grupo: true } });
  const meuIds = new Set(meus.map((m) => m.id));
  const itens = meus.length
    ? await bd.atividade.findMany({
        where: { grupoId: { in: meus.map((m) => m.grupoId) } },
        include: { autor: { include: { pessoa: { select: { foto: true } } } } },
        orderBy: { criadoEm: "desc" },
        take: 120,
      })
    : [];
  const vistaAntes = pessoa.atividadeVistaEm;
  await bd.pessoa.update({ where: { id: pessoa.id }, data: { atividadeVistaEm: new Date() } });

  return (
    <Pagina abas>
      <Cabecalho titulo="Atividade" subtitulo="Tudo que aconteceu nos seus grupos." />
      {itens.length === 0 ? (
        <Vazio emoji="🕊️" titulo="Nada por aqui ainda">Despesas, acertos e comentários dos seus grupos aparecem aqui.</Vazio>
      ) : (
        <ul className="cartao divide-y divide-linha overflow-hidden">
          {itens.map((a) => {
            const meu = meus.find((m) => m.grupoId === a.grupoId);
            const grupo = meu?.grupo;
            const efeito = meu ? ((a.efeitos as Record<string, number>)[meu.id] ?? 0) : 0;
            // Num acerto, efeito positivo é quem pagou; numa despesa, quem emprestou.
            const rotulo = !efeito ? null
              : a.tipo === "acerto" ? (efeito > 0 ? "Você pagou" : "Você recebeu")
              : ["despesa_nova", "despesa_editada", "despesa_restaurada"].includes(a.tipo) ? (efeito > 0 ? "Você emprestou" : "Sua parte")
              : null;
            const nova = (!vistaAntes || a.criadoEm > vistaAntes) && !(a.autorId && meuIds.has(a.autorId));
            const href = a.despesaId ? `/g/${a.grupoId}/d/${a.despesaId}` : a.pagamentoId ? `/g/${a.grupoId}/saldos#acerto-${a.pagamentoId}` : a.tipo === "sorteio" ? `/g/${a.grupoId}/amigo-oculto` : `/g/${a.grupoId}`;
            const tipo = infoTipo(grupo?.tipo ?? "outro");
            return (
              <li key={a.id} className={nova ? "bg-realce-fraco" : ""}>
                <Link href={href} className="flex gap-3 px-4 py-3.5">
                  <span className="relative shrink-0 self-start">
                    {a.autor ? (
                      <Avatar nome={a.autor.nome} cor={a.autor.cor} foto={a.autor.pessoa?.foto} tamanho={40} />
                    ) : (
                      <Selo emoji={tipo.emoji} cor={tipo.cor} tamanho={40} />
                    )}
                    <span className="absolute -bottom-1 -right-1 text-[15px]" aria-hidden>{ICONE[a.tipo] ?? "•"}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] leading-snug">{a.texto.replace(/\$ (?=\d)/g, "$\u00a0")}</span>
                    <span className="mt-0.5 block text-[13px] text-fosco">
                      {grupo?.tipo === "dupla" ? "Só vocês dois" : grupo?.nome} · {haQuanto(a.criadoEm)}
                      {nova && <span className="ml-1.5 font-semibold text-realce">· novo</span>}
                    </span>
                    {rotulo && grupo && (
                      <span className={`numero mt-0.5 block text-[14px] font-semibold ${rotulo === "Você emprestou" || rotulo === "Você recebeu" ? "text-verde" : "text-grafite"}`}>
                        {rotulo}{" "}
                        {formatar(Math.abs(efeito), grupo.moedaBase)}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Pagina>
  );
}
