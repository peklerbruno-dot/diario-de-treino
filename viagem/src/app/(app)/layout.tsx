import { Suspense } from "react";
import { exigirPessoa } from "@/lib/auth";
import { atividadesNovas } from "@/lib/grupos";
import { BotaoNovaDespesa, Navegacao } from "@/componentes/casca";
import { Fila } from "@/componentes/fila";

async function NavegacaoComNovas({ pessoaId, vistaEm }: { pessoaId: string; vistaEm: Date | null }) {
  return <Navegacao novas={await atividadesNovas(pessoaId, vistaEm)} />;
}

export default async function LayoutDoApp({ children }: { children: React.ReactNode }) {
  const pessoa = await exigirPessoa();
  return (
    <>
      <Fila />
      {children}
      <BotaoNovaDespesa />
      {/* O contador chega depois: ele não pode segurar a tela. (Um loading.tsx
          no grupo, não: com ele, salvar às vezes prendia em "Um instante…".) */}
      <Suspense fallback={<Navegacao novas={0} />}>
        <NavegacaoComNovas pessoaId={pessoa.id} vistaEm={pessoa.atividadeVistaEm} />
      </Suspense>
    </>
  );
}
