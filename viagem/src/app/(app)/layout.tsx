import { exigirPessoa } from "@/lib/auth";
import { atividadesNovas } from "@/lib/grupos";
import { BotaoNovaDespesa, Navegacao } from "@/componentes/casca";
import { Fila } from "@/componentes/fila";

export default async function LayoutDoApp({ children }: { children: React.ReactNode }) {
  const pessoa = await exigirPessoa();
  const novas = await atividadesNovas(pessoa.id, pessoa.atividadeVistaEm);
  return (
    <>
      <Fila />
      {children}
      <BotaoNovaDespesa />
      <Navegacao novas={novas} />
    </>
  );
}
