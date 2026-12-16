import { Cabecalho, Pagina } from "@/componentes/pecas";
import { FormularioDeGrupo } from "@/componentes/formulario-grupo";

export const metadata = { title: "Novo grupo" };

export default function NovoGrupo() {
  return (
    <Pagina abas>
      <Cabecalho titulo="Novo grupo" voltar="/" />
      <div className="cartao p-5">
        <FormularioDeGrupo />
      </div>
    </Pagina>
  );
}
