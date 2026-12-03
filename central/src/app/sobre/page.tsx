import Link from "next/link";

export const metadata = { title: "Central — sobre" };

/** Página pública: o que a Central é. É o "home page" do app no Google. */
export default function Sobre() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-[16px] leading-relaxed">
      <h1 className="serifa text-[40px] leading-tight">Central</h1>
      <p className="mt-4 text-grafite">
        A Central é um aplicativo pessoal, de uso de uma pessoa só (Bruno Pekler), que reúne as caixas de e-mail e as agendas dele num lugar
        só: separa o que precisa de resposta, lembra prazos, prepara rascunhos de resposta para ele revisar e mostra o dia numa tela.
      </p>
      <p className="mt-4 text-grafite">
        Ela não é oferecida ao público e não envia e-mails em nome de ninguém. Os rascunhos ficam no Gmail do próprio dono, que decide se
        envia.
      </p>
      <p className="mt-8 flex gap-5 text-[15px]">
        <Link href="/privacidade" className="text-destaque underline">
          Política de privacidade
        </Link>
        <Link href="/entrar" className="text-destaque underline">
          Entrar
        </Link>
      </p>
    </main>
  );
}
