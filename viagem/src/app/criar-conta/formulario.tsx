"use client";

import { criarConta } from "@/app/acoes-publicas";
import { Formulario } from "@/componentes/formulario";
import { CamposDeConta } from "@/componentes/campos-de-conta";

export function FormularioDeConta({ volta }: { volta: string }) {
  return (
    <Formulario acao={criarConta} botao="Criar conta">
      {(e) => (
        <>
          <input type="hidden" name="volta" value={volta} />
          <CamposDeConta estado={e} />
        </>
      )}
    </Formulario>
  );
}
