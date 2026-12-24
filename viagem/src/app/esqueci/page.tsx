import Link from "next/link";
import { clienteDoGoogle } from "@/lib/configuracao";
import { BotaoGoogle, Porta } from "@/componentes/porta";
import { FormularioDeEsqueci } from "./formulario";

// O botão do Google depende de uma configuração salva no banco.
export const dynamic = "force-dynamic";
export const metadata = { title: "Esqueci a senha" };

export default async function Esqueci() {
  const google = Boolean(await clienteDoGoogle());
  return (
    <Porta titulo="Esqueci a senha" subtitulo="Quem administra o seu grupo recebe um aviso e te manda um link para criar outra.">
      {google && (
        <div className="mb-6">
          <p className="mb-2 text-[15px] text-grafite">Se a sua conta usa um e-mail do Google, o jeito mais rápido é entrar com ele:</p>
          <BotaoGoogle />
        </div>
      )}
      <FormularioDeEsqueci />
      <p className="mt-5 text-center text-[15px] text-fosco">
        Lembrou? <Link href="/entrar" className="font-semibold text-realce">Entrar</Link>
      </p>
    </Porta>
  );
}
