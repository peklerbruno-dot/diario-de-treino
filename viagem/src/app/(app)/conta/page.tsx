import { headers } from "next/headers";
import { ehDonoDoApp, exigirPessoa } from "@/lib/auth";
import { avisosLigados, chavePublica } from "@/lib/avisos";
import { clienteDoGoogle, geminiVemDaVercel, googleVemDaVercel } from "@/lib/configuracao";
import { temGemini } from "@/lib/leitor";
import { caminhoDeRetorno, origemDe } from "@/lib/google";
import { Avatar, Cabecalho, Pagina, Secao } from "@/componentes/pecas";
import { AtivarAvisos } from "@/componentes/ativar-avisos";
import { FormularioDeAtalho } from "@/componentes/instalar";
import { FormularioDePerfil, FormularioDeSenha, FormularioDoGemini, FormularioDoGoogle, FormularioDoPix } from "@/componentes/conta";

export const metadata = { title: "Conta" };

export default async function Conta() {
  const pessoa = await exigirPessoa();
  const dono = await ehDonoDoApp(pessoa);
  const origem = origemDe(await headers());
  const [google, gemini] = dono ? await Promise.all([clienteDoGoogle(), temGemini()]) : [null, false];

  return (
    <Pagina abas>
      <Cabecalho titulo="Conta" />
      <section className="cartao flex items-center gap-4 p-5">
        <Avatar nome={pessoa.nome} cor="#1f3a8a" foto={pessoa.foto} tamanho={64} />
        <div className="min-w-0">
          <p className="truncate text-[19px] font-bold">{pessoa.nome}</p>
          <p className="truncate text-[14px] text-fosco">{pessoa.email}</p>
          <p className="text-[13px] text-fosco">{pessoa.temGoogle ? "Entra com o Google" : "Entra com e-mail e senha"}</p>
        </div>
      </section>

      <Secao titulo="Sua chave Pix">
        <div className="cartao p-4"><FormularioDoPix pix={pessoa.pix} /></div>
      </Secao>

      {avisosLigados() && (
        <Secao titulo="Avisos no celular">
          <div id="avisos" className="cartao p-4"><AtivarAvisos chavePublica={chavePublica()} /></div>
        </Secao>
      )}

      <Secao titulo="Instalar no celular">
        <div className="cartao p-4"><FormularioDeAtalho /></div>
      </Secao>

      <Secao titulo="Perfil">
        <div className="cartao p-4"><FormularioDePerfil nome={pessoa.nome} /></div>
      </Secao>

      <Secao titulo={pessoa.temSenha ? "Senha" : "Criar senha"}>
        <div className="cartao p-4"><FormularioDeSenha temSenha={pessoa.temSenha} /></div>
      </Secao>

      {dono && (
        <>
          <Secao titulo="App · Entrar com o Google">
            <div className="cartao p-4">
              <FormularioDoGoogle ligado={Boolean(google)} pelaVercel={googleVemDaVercel()} retorno={origem + caminhoDeRetorno} origem={origem} />
            </div>
          </Secao>
          <Secao titulo="App · Leitura de recibo">
            <div className="cartao p-4">
              <FormularioDoGemini ligado={gemini} pelaVercel={geminiVemDaVercel()} />
            </div>
          </Secao>
          <p className="mt-2 px-1 text-[13px] text-fosco">Estes dois ajustes valem para o app inteiro e só aparecem para você, o dono.</p>
        </>
      )}

      <form action="/sair" method="post" className="mt-8">
        <button className="botao-leve w-full text-vermelho">Sair</button>
      </form>
    </Pagina>
  );
}
