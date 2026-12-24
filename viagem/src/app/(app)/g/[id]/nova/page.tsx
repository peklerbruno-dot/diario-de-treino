import { exigirMembro } from "@/lib/auth";
import { membrosDoGrupo } from "@/lib/grupos";
import { hoje } from "@/lib/datas";
import { temGemini } from "@/lib/leitor";
import { Cabecalho, Pagina } from "@/componentes/pecas";
import { TipoDeLancamento } from "@/componentes/tipo-de-lancamento";
import { FormularioDeDespesa } from "@/componentes/formulario-despesa";

export const maxDuration = 60;
export const metadata = { title: "Nova despesa" };

export default async function NovaDespesa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { eu, grupo } = await exigirMembro(id);
  const membros = (await membrosDoGrupo(id)).filter((m) => !m.saiu);
  return (
    <Pagina abas>
      <Cabecalho titulo="Lançar" voltar={`/g/${id}`} subtitulo={grupo.nome} />
      <TipoDeLancamento grupoId={id} ativo="gasto" />
      <FormularioDeDespesa
        grupoId={id}
        membros={membros}
        euId={eu.id}
        moedaBase={grupo.moedaBase}
        cambios={(grupo.cambios as Record<string, number>) ?? {}}
        hoje={hoje()}
        temLeitura={await temGemini()}
      />
    </Pagina>
  );
}
