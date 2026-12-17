import Link from "next/link";
import { clienteDoGoogle } from "@/lib/configuracao";
import { BotaoGoogle, Porta, Separador } from "@/componentes/porta";
import { FormularioDeConta } from "./formulario";

export const metadata = { title: "Criar conta" };

export default async function CriarConta({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams;
  const google = Boolean(await clienteDoGoogle());
  return (
    <Porta titulo="Criar conta" subtitulo="Grátis. Depois é só criar um grupo ou abrir o convite de um amigo.">
      {google && (
        <>
          <BotaoGoogle volta={volta} texto="Continuar com o Google" />
          <Separador />
        </>
      )}
      <FormularioDeConta volta={volta ?? "/"} />
      <p className="mt-5 text-center text-[15px] text-fosco">
        Já tem conta? <Link href="/entrar" className="font-semibold text-realce">Entrar</Link>
      </p>
    </Porta>
  );
}
