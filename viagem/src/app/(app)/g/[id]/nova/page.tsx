import { exigirMembro } from "@/lib/auth";
import { membrosDoGrupo } from "@/lib/grupos";
import { hoje } from "@/lib/datas";
import { Pagina } from "@/componentes/pecas";
import { TipoDeLancamento } from "@/componentes/tipo-de-lancamento";
import { FormularioDeDespesa } from "@/componentes/formulario-despesa";

export const metadata = { title: "Nova despesa" };

export default async function NovaDespesa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { eu, grupo } = await exigirMembro(id);
  const membros = (await membrosDoGrupo(id)).filter((m) => !m.saiu);
  return (
    <Pagina>
      <TipoDeLancamento grupoId={id} ativo="gasto" />
      <FormularioDeDespesa
        grupoId={id}
        membros={membros}
        euId={eu.id}
        moedaBase={grupo.moedaBase}
        cambios={(grupo.cambios as Record<string, number>) ?? {}}
        hoje={hoje()}
      />
    </Pagina>
  );
}
