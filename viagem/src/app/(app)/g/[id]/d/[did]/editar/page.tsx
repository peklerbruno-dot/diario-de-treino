import { notFound } from "next/navigation";
import { bd } from "@/lib/bd";
import { exigirMembro } from "@/lib/auth";
import { membrosDoGrupo } from "@/lib/grupos";
import { hoje } from "@/lib/datas";
import { Cabecalho, Pagina } from "@/componentes/pecas";
import { FormularioDeDespesa } from "@/componentes/formulario-despesa";

export const metadata = { title: "Editar despesa" };

export default async function EditarDespesa({ params }: { params: Promise<{ id: string; did: string }> }) {
  const { id, did } = await params;
  const { eu, grupo } = await exigirMembro(id);
  const despesa = await bd.despesa.findFirst({
    where: { id: did, grupoId: id, apagadoEm: null },
    include: { pagadores: true, partes: true },
  });
  if (!despesa) notFound();
  // Quem saiu do grupo continua aparecendo nas despesas em que estava.
  const envolvidos = new Set([...despesa.pagadores, ...despesa.partes].map((p) => p.membroId));
  const membros = (await membrosDoGrupo(id)).filter((m) => !m.saiu || envolvidos.has(m.id));
  return (
    <Pagina>
      <Cabecalho titulo="Editar" voltar={`/g/${id}/d/${did}`} />
      <FormularioDeDespesa
        grupoId={id}
        membros={membros}
        euId={eu.id}
        moedaBase={grupo.moedaBase}
        cambios={(grupo.cambios as Record<string, number>) ?? {}}
        hoje={hoje()}
        despesa={despesa}
      />
    </Pagina>
  );
}
