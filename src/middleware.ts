import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { rateLimiter, RATE_LIMIT_CONFIGS, RateLimitConfig } from "@/lib/security/rate-limiter";
import { applySecurityHeaders } from "@/lib/security/headers";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Rate limiting para APIs
  if (pathname.startsWith("/api/")) {
    // Em ambiente de teste, usa limites mais altos para evitar falsos positivos
    const isTestEnv = process.env.PLAYWRIGHT === "1";
    // Determina config de rate limit baseada no endpoint
    let configName: keyof typeof RATE_LIMIT_CONFIGS = "publicRead";

    if (pathname.startsWith("/api/auth/")) {
      configName = "auth";
    } else if (pathname.startsWith("/api/scrapers/")) {
      configName = "scraper";
    } else if (pathname.startsWith("/api/images/")) {
      configName = "images";
    } else if (pathname.includes("/lots") && request.method !== "GET") {
      configName = "write";
    } else if (pathname.includes("/search")) {
      configName = "search";
    }

    // Em ambiente de teste, usa config com limites mais altos
    let config: RateLimitConfig = RATE_LIMIT_CONFIGS[configName];
    if (isTestEnv) {
      config = { ...config, maxRequests: config.maxRequests * 10, windowMs: config.windowMs };
    }
    // Chave baseada em IP + user agent (para APIs públicas)
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || request.headers.get("x-real-ip")
      || "unknown";
    const key = `${ip}:${pathname}`;

    const result = rateLimiter.check(key, config);

    const response = NextResponse.next();

    // Adiciona headers de rate limit
    response.headers.set("X-RateLimit-Limit", config.maxRequests.toString());
    response.headers.set("X-RateLimit-Remaining", result.remaining.toString());
    response.headers.set("X-RateLimit-Reset", Math.ceil(result.resetAt / 1000).toString());

    if (!result.allowed) {
      return new NextResponse(
        JSON.stringify({
          error: "Rate limit exceeded",
          retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000)
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "X-RateLimit-Limit": config.maxRequests.toString(),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": Math.ceil(result.resetAt / 1000).toString(),
            "Retry-After": Math.ceil((result.resetAt - Date.now()) / 1000).toString(),
          },
        }
      );
    }

    return response;
  }

  // Para rotas não-API: aplica headers de segurança
  let response: Response = NextResponse.next();
  response = applySecurityHeaders(response, { csp: true, apiType: "private" });

  // Apenas protege a página de perfil (e rotas que começam com /perfil)
  if (pathname.startsWith("/perfil")) {
    const sessionToken =
      request.cookies.get("authjs.session-token")?.value ||
      request.cookies.get("__Secure-authjs.session-token")?.value;

    if (!sessionToken) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return response;
}

export const config = {
  // Aplica middleware a todas as rotas exceto static files
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.webp$|.*\\.ico$).*)"],
};