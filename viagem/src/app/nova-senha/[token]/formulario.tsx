"use client";

import { definirNovaSenha } from "@/app/acoes-publicas";
import { Formulario } from "@/componentes/formulario";

export function FormularioDeNovaSenha({ token }: { token: string }) {
  return (
    <Formulario acao={definirNovaSenha} botao="Salvar e entrar">
      {() => (
        <>
          <input type="hidden" name="token" value={token} />
          <label className="block">
            <span className="rotulo">Nova senha</span>
            <input name="senha" type="password" required minLength={8} autoComplete="new-password" className="campo" placeholder="Pelo menos 8 caracteres" />
          </label>
          <label className="block">
            <span className="rotulo">Repita a senha</span>
            <input name="repetida" type="password" required minLength={8} autoComplete="new-password" className="campo" />
          </label>
        </>
      )}
    </Formulario>
  );
}
