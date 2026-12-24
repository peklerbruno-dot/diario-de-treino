import { NextResponse, type NextRequest } from "next/server";

/**
 * Barreira rasa: sem cookie de sessão, nem chega a renderizar. A conferência
 * da assinatura é no servidor (`src/lib/auth.ts`); aqui só se evita trabalho.
 */
export function middleware(pedido: NextRequest) {
  const { pathname, search } = pedido.nextUrl;
  const publica =
    pathname === "/entrar" ||
    pathname === "/criar-conta" ||
    pathname === "/esqueci" ||
    pathname.startsWith("/nova-senha/") ||
    pathname.startsWith("/convite/") ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/_next");

  if (!pedido.cookies.has("viagem_sessao") && !publica) {
    const url = pedido.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = pathname === "/" ? "" : `?volta=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // As rotas de API respondem com o próprio erro (a fila sem internet precisa de 401, não de um redirecionamento).
  matcher: ["/((?!api/g|api/cron|api/saude|manifest.webmanifest|sw.js|offline.html|icone-|apple-touch-icon|favicon).*)"],
};
