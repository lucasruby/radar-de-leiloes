import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Apenas protege a página de perfil (e rotas que começam com /perfil)
  if (pathname.startsWith("/perfil")) {
    const sessionToken = 
      request.cookies.get("authjs.session-token")?.value || 
      request.cookies.get("__Secure-authjs.session-token")?.value;
      
    if (!sessionToken) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // Ignora totalmente rotas de API e arquivos estáticos
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};