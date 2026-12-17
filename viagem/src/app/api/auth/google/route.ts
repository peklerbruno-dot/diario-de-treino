import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { destinoSeguro } from "@/lib/auth";
import { novoPkce, origemDe, urlDeEntrada } from "@/lib/google";

/** Começa o "Entrar com o Google": guarda estado e verificador num cookie curto e vai ao Google. */
export async function GET(pedido: Request) {
  const origem = origemDe(pedido.headers);
  const volta = destinoSeguro(new URL(pedido.url).searchParams.get("volta"));
  const { verificador, desafio, estado } = novoPkce();
  const url = await urlDeEntrada(origem, desafio, estado);
  if (!url) return NextResponse.redirect(new URL("/entrar?erro=google-desligado", origem));
  (await cookies()).set("viagem_google", JSON.stringify({ estado, verificador, volta }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return NextResponse.redirect(url);
}
