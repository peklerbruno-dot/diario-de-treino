import Link from "next/link";

export const metadata = { title: "Central — privacidade" };

/** Página pública: a política de privacidade que o Google pede para publicar o app. */
export default function Privacidade() {
  const item = "mt-3 text-grafite";
  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-[16px] leading-relaxed">
      <h1 className="serifa text-[34px] leading-tight">Política de privacidade da Central</h1>
      <p className={item}>
        A Central é um aplicativo pessoal, usado só pelo seu dono, Bruno Pekler. Esta página explica o que ele faz com os dados das contas
        Google que o próprio dono conecta.
      </p>
      <h2 className="mt-8 text-[18px] font-semibold">O que a Central acessa</h2>
      <p className={item}>
        Com a permissão do dono: os e-mails (Gmail), para separar o que precisa de resposta e criar rascunhos; a agenda (Google Agenda), para
        mostrar compromissos e criar eventos que ele pede; e os arquivos que a própria Central cria no Google Drive, quando ele salva um anexo.
      </p>
      <h2 className="mt-8 text-[18px] font-semibold">O que guarda</h2>
      <p className={item}>
        No banco de dados da Central ficam o assunto, o remetente, um resumo curto e a categoria de cada conversa, as tarefas, os rascunhos
        que o dono salvou e o acesso às contas (cifrado). O texto completo dos e-mails não é guardado: ele é lido do Gmail na hora em que é
        preciso.
      </p>
      <h2 className="mt-8 text-[18px] font-semibold">Com quem compartilha</h2>
      <p className={item}>
        Com ninguém, para fins comerciais. Para resumir e classificar e-mails, trechos deles passam por serviços de inteligência artificial
        (Google Gemini e Anthropic Claude), só para essa tarefa e a pedido do dono. Os dados não são vendidos nem usados para publicidade, e o
        uso das APIs do Google segue a Política de Dados do Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado.
      </p>
      <h2 className="mt-8 text-[18px] font-semibold">Como apagar</h2>
      <p className={item}>
        O dono pode desconectar qualquer conta em Ajustes, o que apaga os dados dela na Central, ou revogar o acesso em
        myaccount.google.com/permissions.
      </p>
      <p className="mt-8 text-[15px]">
        <Link href="/sobre" className="text-destaque underline">
          Sobre a Central
        </Link>
      </p>
    </main>
  );
}
