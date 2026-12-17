"use client";

import { aceitarConvite } from "@/app/acoes-publicas";
import { Formulario } from "@/componentes/formulario";
import { CamposDeConta } from "@/componentes/campos-de-conta";
import { BotaoGoogle, Separador } from "@/componentes/porta";

export function FormularioDeConvite({
  convite,
  livres,
  logado,
  google,
}: {
  convite: string;
  livres: { id: string; nome: string }[];
  logado: string | null;
  google: boolean;
}) {
  return (
    <Formulario acao={aceitarConvite} botao={logado ? `Entrar no grupo como ${logado.split(" ")[0]}` : "Criar conta e entrar"}>
      {(e) => (
        <>
          <input type="hidden" name="convite" value={convite} />
          {livres.length > 0 && (
            <fieldset>
              <legend className="rotulo">Você já está nas contas?</legend>
              <p className="mb-2 text-[14px] text-fosco">Se alguém já te pôs no grupo, escolha seu nome: tudo que estava nele passa a ser seu.</p>
              <div className="space-y-1.5">
                {livres.map((m) => (
                  <label key={m.id} className="flex min-h-[48px] items-center gap-3 rounded-folha border border-regua px-3">
                    <input type="radio" name="membro" value={m.id} defaultChecked={e?.valores?.membro === m.id} className="h-5 w-5 accent-[var(--realce)]" />
                    <span>Sou {m.nome}</span>
                  </label>
                ))}
                <label className="flex min-h-[48px] items-center gap-3 rounded-folha border border-regua px-3">
                  <input type="radio" name="membro" value="novo" defaultChecked={!e?.valores?.membro || e.valores.membro === "novo"} className="h-5 w-5 accent-[var(--realce)]" />
                  <span>Não estou na lista</span>
                </label>
              </div>
            </fieldset>
          )}
          {!logado && google && (
            <>
              <p className="text-[14px] text-fosco">Para escolher seu nome com o Google, entre primeiro e volte a este link:</p>
              <BotaoGoogle volta={`/convite/${convite}`} />
              <Separador />
            </>
          )}
          {!logado && <CamposDeConta estado={e} />}
        </>
      )}
    </Formulario>
  );
}
