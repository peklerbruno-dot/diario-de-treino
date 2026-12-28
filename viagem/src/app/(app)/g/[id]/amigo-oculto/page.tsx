import { notFound } from "next/navigation";
import { cancelarAmigoOculto } from "@/acoes/amigo-oculto";
import { FormularioDeSorteio, QuemEuTirei } from "@/componentes/amigo-oculto";
import { BotaoConfirmar } from "@/componentes/confirmar";
import { Aviso, Avatar, Cabecalho, Pagina, Secao } from "@/componentes/pecas";
import { exigirMembro } from "@/lib/auth";
import { bd } from "@/lib/bd";
import { primeiroNome } from "@/lib/cores";
import { curta } from "@/lib/datas";
import { membrosDoGrupo } from "@/lib/grupos";

export const metadata = { title: "Amigo oculto" };

/** O resultado nunca passa por aqui: ver `verQuemTirei`. */
export default async function AmigoOculto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ eu, grupo }, membros, sorteio] = await Promise.all([
    exigirMembro(id),
    membrosDoGrupo(id),
    bd.amigoOculto.findUnique({ where: { grupoId: id }, include: { pares: { select: { membroId: true, vistoEm: true } } } }),
  ]);
  if (grupo.tipo === "dupla") notFound();
  const nome = (m: { id: string; nome: string }) => (m.id === eu.id ? "Você" : primeiroNome(m.nome));
  const pessoas = membros.filter((m) => !m.saiu).map((m) => ({ id: m.id, nome: m.nome, cor: m.cor, foto: m.foto, semConta: !m.pessoaId }));

  if (!sorteio) {
    return (
      <Pagina abas>
        <Cabecalho titulo="Amigo oculto" voltar={`/g/${id}`} subtitulo="O app sorteia. Cada um só vê quem tirou." />
        <FormularioDeSorteio grupoId={id} euId={eu.id} pessoas={pessoas} inicio={pessoas.map((p) => p.id)} />
      </Pagina>
    );
  }

  const visto = new Map(sorteio.pares.map((p) => [p.membroId, Boolean(p.vistoEm)]));
  const participam = membros.filter((m) => visto.has(m.id));
  const sairam = participam.filter((m) => m.saiu).map(nome);
  const mando = sorteio.criadoPorId === eu.id || eu.admin;
  const detalhes = [sorteio.limite, sorteio.data && curta(sorteio.data)].filter(Boolean).join(" · ");
  return (
    <Pagina abas>
      <Cabecalho titulo="Amigo oculto" voltar={`/g/${id}`} subtitulo={detalhes || undefined} />
      {sairam.length > 0 && <div className="mb-3"><Aviso tom="atencao">{sairam.join(", ")} saiu do grupo. {mando ? "Sorteie de novo." : "Peça para sortear de novo."}</Aviso></div>}
      <section className="cartao p-5">
        {visto.has(eu.id) ? <QuemEuTirei key={sorteio.id} grupoId={id} /> : <p className="text-center text-[15px] text-grafite">Você não está neste sorteio.</p>}
      </section>
      <Secao titulo={`Já viram · ${[...visto.values()].filter(Boolean).length} de ${visto.size}`}>
        <ul className="cartao divide-y divide-linha">
          {participam.map((m) => (
            <li key={m.id} className="flex min-h-[52px] items-center gap-3 px-4 py-2">
              <Avatar nome={m.nome} cor={m.cor} foto={m.foto} tamanho={32} />
              <span className="flex-1 font-medium">{nome(m)}</span>
              <span className={`text-[14px] ${visto.get(m.id) ? "text-verde" : "text-fosco"}`}>{visto.get(m.id) ? "✓ viu" : m.pessoaId ? "ainda não" : "sem conta"}</span>
            </li>
          ))}
        </ul>
      </Secao>
      {mando && (
        <details className="mt-6">
          <summary className="flex min-h-[44px] cursor-pointer items-center justify-center text-[15px] font-semibold text-realce">Mudar ou sortear de novo</summary>
          <p className="my-3 px-1 text-[14px] text-grafite">O sorteio de agora deixa de valer e todo mundo é avisado.</p>
          <FormularioDeSorteio key={sorteio.id} grupoId={id} euId={eu.id} pessoas={pessoas} inicio={pessoas.filter((p) => visto.has(p.id)).map((p) => p.id)} limite={sorteio.limite} data={sorteio.data ?? ""} refazer={sorteio.id} />
          <form action={cancelarAmigoOculto} className="mt-3 text-center">
            <input type="hidden" name="grupoId" value={id} />
            <input type="hidden" name="sorteioId" value={sorteio.id} />
            <BotaoConfirmar pergunta="Cancelar o amigo oculto? Ninguém mais vê quem tirou." className="min-h-[44px] px-4 text-[15px] font-semibold text-vermelho">Cancelar o amigo oculto</BotaoConfirmar>
          </form>
        </details>
      )}
    </Pagina>
  );
}
