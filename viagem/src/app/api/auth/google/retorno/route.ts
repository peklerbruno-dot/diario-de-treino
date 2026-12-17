import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { bd } from "@/lib/bd";
import { novoId } from "@/lib/ids";
import { abrirSessao, destinoSeguro, iguais } from "@/lib/auth";
import { origemDe, trocarCodigo } from "@/lib/google";

/**
 * A volta do Google. Três casos:
 *   - já entrou pelo Google antes: entra;
 *   - tem conta com o mesmo e-mail (verificado pelo Google): liga as duas e entra
 *     — é também o "esqueci a senha" de quem criou conta com e-mail;
 *   - não tem conta: cria, com nome e foto do Google.
 */
export async function GET(pedido: Request) {
  const origem = origemDe(pedido.headers);
  const url = new URL(pedido.url);
  const jar = await cookies();
  const guardado = jar.get("viagem_google")?.value;
  jar.delete({ name: "viagem_google", path: "/api/auth/google" });
  const falhar = (motivo: string) => NextResponse.redirect(new URL(`/entrar?erro=${motivo}`, origem));

  if (url.searchParams.get("error")) return falhar("google-cancelado");
  let sessao: { estado: string; verificador: string; volta: string };
  try {
    sessao = JSON.parse(guardado ?? "");
  } catch {
    return falhar("google-expirou");
  }
  const estado = url.searchParams.get("state") ?? "";
  const codigo = url.searchParams.get("code") ?? "";
  if (!codigo || !iguais(estado, sessao.estado)) return falhar("google-expirou");

  let perfil;
  try {
    perfil = await trocarCodigo(origem, codigo, sessao.verificador);
  } catch (e) {
    console.error("[google]", e);
    return falhar("google-falhou");
  }
  if (!perfil.emailVerificado) return falhar("google-email");

  let pessoa = await bd.pessoa.findUnique({ where: { googleId: perfil.sub } });
  if (!pessoa) {
    const porEmail = await bd.pessoa.findUnique({ where: { email: perfil.email } });
    pessoa = porEmail
      ? await bd.pessoa.update({
          where: { id: porEmail.id },
          data: { googleId: perfil.sub, foto: porEmail.foto || perfil.foto },
        })
      : await bd.pessoa.create({
          data: { id: novoId(), nome: perfil.nome, email: perfil.email, googleId: perfil.sub, foto: perfil.foto },
        });
  } else if (perfil.foto && perfil.foto !== pessoa.foto) {
    await bd.pessoa.update({ where: { id: pessoa.id }, data: { foto: perfil.foto } });
  }

  await abrirSessao(pessoa.id);
  return NextResponse.redirect(new URL(destinoSeguro(sessao.volta), origem));
}
