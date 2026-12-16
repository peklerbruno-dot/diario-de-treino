"use client";

import { definirSenha, salvarChaveDoGemini, salvarClienteDoGoogle, salvarPerfil, salvarPix } from "@/acoes/conta";
import { Formulario } from "./formulario";
import { Aviso } from "./pecas";
import { comoVeio } from "@/lib/formulario";

export function FormularioDePerfil({ nome }: { nome: string }) {
  return (
    <Formulario acao={salvarPerfil} botao="Salvar nome">
      {(e) => (
        <>
          {e?.valores?.ok && <Aviso tom="ok">Nome salvo — já aparece em todos os grupos.</Aviso>}
          <label className="block">
            <span className="rotulo">Seu nome</span>
            <input name="nome" required className="campo" defaultValue={comoVeio(e, "nome", nome)} autoComplete="name" />
          </label>
        </>
      )}
    </Formulario>
  );
}

export function FormularioDoPix({ pix }: { pix: string }) {
  return (
    <Formulario acao={salvarPix} botao="Salvar chave Pix">
      {(e) => (
        <>
          {e?.valores?.ok && <Aviso tom="ok">{e.valores.pix ? "Chave salva." : "Chave removida."}</Aviso>}
          <p className="text-[14px] text-fosco">Quem for te pagar vê esta chave no “Acertar”, com o Pix copia-e-cola já com o valor certo. Vale para todos os grupos.</p>
          <input name="pix" className="campo" defaultValue={comoVeio(e, "pix", pix)} placeholder="CPF, celular, e-mail ou chave aleatória" autoCapitalize="none" aria-label="Chave Pix" />
        </>
      )}
    </Formulario>
  );
}

export function FormularioDeSenha({ temSenha }: { temSenha: boolean }) {
  return (
    <Formulario acao={definirSenha} botao={temSenha ? "Trocar senha" : "Criar senha"}>
      {(e) => (
        <>
          {e?.valores?.ok && <Aviso tom="ok">Senha salva.</Aviso>}
          {!temSenha && <p className="text-[14px] text-fosco">Você entra pelo Google. Uma senha deixa entrar também com e-mail.</p>}
          {temSenha && (
            <label className="block">
              <span className="rotulo">Senha atual</span>
              <input name="atual" type="password" required className="campo" autoComplete="current-password" />
            </label>
          )}
          <label className="block">
            <span className="rotulo">Nova senha</span>
            <input name="nova" type="password" required minLength={8} className="campo" autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
          </label>
        </>
      )}
    </Formulario>
  );
}

export function FormularioDoGoogle({ ligado, pelaVercel, retorno, origem }: { ligado: boolean; pelaVercel: boolean; retorno: string; origem: string }) {
  if (pelaVercel) return <p className="text-[15px]">✓ Ligado (configurado na Vercel).</p>;
  return (
    <Formulario acao={salvarClienteDoGoogle} botao={ligado ? "Trocar o cliente" : "Ligar o “Entrar com o Google”"}>
      {(e) => (
        <>
          {(e?.valores?.ok === "google" || (ligado && !e?.valores?.ok)) && <Aviso tom="ok">✓ Ligado. Todo mundo já vê o botão “Entrar com o Google”.</Aviso>}
          {e?.valores?.ok === "google-desligado" && <Aviso tom="atencao">Desligado.</Aviso>}
          <ol className="list-decimal space-y-1.5 pl-5 text-[14px] text-grafite">
            <li>
              Abra <a className="font-semibold text-realce" href="https://console.cloud.google.com/auth/clients/create" target="_blank" rel="noreferrer">console.cloud.google.com → Clientes</a>{" "}
              (entre com sua conta Google; se pedir, crie um projeto “Racha” e configure a tela de consentimento como <strong>Externo</strong>, com nome “Racha” e seu e-mail).
            </li>
            <li>Tipo de aplicativo: <strong>Aplicativo da Web</strong>.</li>
            <li>
              Em <strong>URIs de redirecionamento autorizados</strong>, adicione exatamente:
              <code className="mt-1 block break-all rounded-lg bg-linha px-2 py-1.5 text-[13px]">{retorno}</code>
            </li>
            <li>Em <strong>Origens JavaScript autorizadas</strong>, adicione <code className="break-all rounded bg-linha px-1 text-[13px]">{origem}</code>.</li>
            <li>Crie e copie o <strong>ID do cliente</strong> e a <strong>Chave secreta</strong> para cá.</li>
            <li>Em <strong>Público-alvo</strong>, toque em <strong>Publicar app</strong> (senão só você consegue entrar).</li>
          </ol>
          <label className="block">
            <span className="rotulo">ID do cliente</span>
            <input name="clienteId" className="campo" defaultValue={comoVeio(e, "clienteId")} placeholder="…apps.googleusercontent.com" autoCapitalize="none" autoComplete="off" />
          </label>
          <label className="block">
            <span className="rotulo">Chave secreta do cliente</span>
            <input name="segredo" type="password" className="campo" placeholder="GOCSPX-…" autoComplete="off" />
          </label>
          {ligado && (
            <button name="desligar" value="1" formNoValidate className="text-[14px] text-fosco">Desligar o login com o Google</button>
          )}
        </>
      )}
    </Formulario>
  );
}

export function FormularioDoGemini({ ligado, pelaVercel }: { ligado: boolean; pelaVercel: boolean }) {
  if (pelaVercel) return <p className="text-[15px]">✓ Ligada (configurada na Vercel).</p>;
  return (
    <Formulario acao={salvarChaveDoGemini} botao={ligado ? "Trocar a chave" : "Ligar a leitura de recibo"}>
      {(e) => (
        <>
          {(e?.valores?.ok === "gemini" || (ligado && !e?.valores?.ok)) && <Aviso tom="ok">✓ Ligada. A foto do recibo já preenche a despesa.</Aviso>}
          {e?.valores?.ok === "gemini-desligado" && <Aviso tom="atencao">Desligada.</Aviso>}
          <p className="text-[14px] text-grafite">
            Grátis, 1 minuto: abra <a className="font-semibold text-realce" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>, toque em <strong>Create API key</strong> e cole aqui (começa com “AIza”).
          </p>
          <input name="chave" type="password" className="campo" placeholder="AIza…" autoComplete="off" aria-label="Chave do Gemini" />
          {ligado && (
            <button name="desligar" value="1" formNoValidate className="text-[14px] text-fosco">Desligar a leitura de recibo</button>
          )}
        </>
      )}
    </Formulario>
  );
}
