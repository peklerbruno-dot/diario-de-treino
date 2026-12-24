import Link from "next/link";
import { redirect } from "next/navigation";
import { destinoSeguro, pessoaAtual } from "@/lib/auth";
import { clienteDoGoogle } from "@/lib/configuracao";
import { Aviso } from "@/componentes/pecas";
import { BotaoGoogle, Porta, Separador } from "@/componentes/porta";
import { FormularioDeEntrada } from "./formulario";

export const metadata = { title: "Entrar" };

const ERROS: Record<string, string> = {
  "google-desligado": "O login com o Google ainda não foi ligado. Entre com e-mail e senha.",
  "google-cancelado": "O Google não concluiu a entrada. Tente de novo.",
  "google-expirou": "A entrada demorou demais. Tente de novo.",
  "google-falhou": "Não consegui falar com o Google agora. Tente de novo.",
  "google-email": "O Google não confirmou esse e-mail. Use outra conta.",
};

export default async function Entrar({ searchParams }: { searchParams: Promise<{ volta?: string; erro?: string }> }) {
  const { volta, erro } = await searchParams;
  if (await pessoaAtual()) redirect(destinoSeguro(volta));
  const google = Boolean(await clienteDoGoogle());
  return (
    <Porta titulo="Entrar" subtitulo="As contas do grupo, divididas sem drama.">
      {erro && ERROS[erro] && <div className="mb-4"><Aviso tom="erro">{ERROS[erro]}</Aviso></div>}
      {google && (
        <>
          <BotaoGoogle volta={volta} />
          <Separador />
        </>
      )}
      <FormularioDeEntrada volta={volta ?? "/"} />
      <p className="mt-5 text-center text-[15px] text-fosco">
        Primeira vez?{" "}
        <Link href={`/criar-conta${volta ? `?volta=${encodeURIComponent(volta)}` : ""}`} className="font-semibold text-realce">Crie sua conta</Link>
        <br />
        <Link href="/esqueci" className="inline-flex min-h-[44px] items-center font-semibold text-realce">Esqueci a senha</Link>
      </p>
    </Porta>
  );
}
