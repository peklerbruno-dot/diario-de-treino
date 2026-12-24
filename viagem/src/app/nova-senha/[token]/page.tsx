import Link from "next/link";
import { trocaValida } from "@/lib/troca-de-senha";
import { primeiroNome } from "@/lib/cores";
import { Porta } from "@/componentes/porta";
import { FormularioDeNovaSenha } from "./formulario";

export const metadata = { title: "Nova senha" };

export default async function NovaSenha({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const troca = await trocaValida(token);
  if (!troca) {
    return (
      <Porta titulo="Link vencido" subtitulo="Esse link já foi usado ou passou de 48 horas. Peça um novo a quem administra o seu grupo.">
        <Link href="/esqueci" className="botao w-full">Pedir outro link</Link>
      </Porta>
    );
  }
  return (
    <Porta titulo={`Oi, ${primeiroNome(troca.pessoa.nome)}`} subtitulo={`Crie a nova senha da conta ${troca.pessoa.email}.`}>
      <FormularioDeNovaSenha token={token} />
    </Porta>
  );
}
