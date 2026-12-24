"use client";

import { pedirNovaSenha } from "@/app/acoes-publicas";
import { Formulario } from "@/componentes/formulario";
import { Aviso } from "@/componentes/pecas";
import { comoVeio } from "@/lib/formulario";

export function FormularioDeEsqueci() {
  return (
    <Formulario acao={pedirNovaSenha} botao="Pedir link de nova senha">
      {(e) =>
        e?.valores?.ok ? (
          <Aviso tom="ok">
            Pedido enviado. Se esse e-mail tem conta, quem administra os seus grupos recebeu um aviso no celular para te mandar o link. Se demorar, fale com essa pessoa direto pelo WhatsApp.
          </Aviso>
        ) : (
          <label className="block">
            <span className="rotulo">E-mail da sua conta</span>
            <input name="email" type="email" autoComplete="email" required className="campo" defaultValue={comoVeio(e, "email")} />
          </label>
        )
      }
    </Formulario>
  );
}
