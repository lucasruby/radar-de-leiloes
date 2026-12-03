/**
 * Security Headers e CSP para Next.js
 * Configuração de Content Security Policy e headers de segurança
 */

// CSP Directives
const CSP_DIRECTIVES = {
  // Scripts: apenas do próprio domínio e inline hashes para scripts necessários
  "script-src": [
    "'self'",
    "'unsafe-inline'", // Necessário para Next.js inline scripts
    "'unsafe-eval'", // Necessário para React dev e alguns libs
    "https://www.googletagmanager.com",
    "https://www.google-analytics.com",
  ].join(" "),

  // Styles: próprio domínio e inline para Tailwind/emotion
  "style-src": [
    "'self'",
    "'unsafe-inline'", // Necessário para Tailwind JIT e styled-components
    "https://fonts.googleapis.com",
  ].join(" "),

  // Fonts
  "font-src": [
    "'self'",
    "data:",
    "https://fonts.gstatic.com",
  ].join(" "),

  // Images: próprio domínio, data URIs, e domínios de imagens permitidos
  "img-src": [
    "'self'",
    "data:",
    "blob:",
    "https://*.googleapis.com",
    "https://*.googleusercontent.com",
    "https://*.gravatar.com",
  ].join(" "),

  // Connect: APIs permitidas
  "connect-src": [
    "'self'",
    "https://*.google-analytics.com",
    "https://*.googletagmanager.com",
    "https://vitals.vercel-insights.com",
  ].join(" "),

  // Frames: apenas próprio domínio
  "frame-src": [
    "'self'",
  ].join(" "),

  // Objects: nenhum
  "object-src": ["'none'"].join(" "),

  // Base URI: próprio domínio
  "base-uri": ["'self'"].join(" "),

  // Form action: próprio domínio
  "form-action": ["'self'"].join(" "),

  // Frame ancestors: nenhum (evita clickjacking)
  "frame-ancestors": ["'none'"].join(" "),

  // Upgrade insecure requests
  "upgrade-insecure-requests": true,
};

/**
 * Gera string CSP para header
 */
export function generateCSP(nonce?: string): string {
  const directives: string[] = [];

  for (const [directive, value] of Object.entries(CSP_DIRECTIVES)) {
    if (value === true) {
      directives.push(directive);
    } else {
      let directiveValue = value;
      if (nonce && (directive === "script-src" || directive === "style-src")) {
        directiveValue += ` 'nonce-${nonce}'`;
      }
      directives.push(`${directive} ${directiveValue}`);
    }
  }

  return directives.join("; ");
}

/**
 * Headers de segurança padrão
 */
export const SECURITY_HEADERS = {
  // Previne MIME type sniffing
  "X-Content-Type-Options": "nosniff",

  // Previne clickjacking
  "X-Frame-Options": "DENY",

  // Proteção XSS (legacy mas ainda útil)
  "X-XSS-Protection": "1; mode=block",

  // Referrer policy
  "Referrer-Policy": "strict-origin-when-cross-origin",

  // Permissions policy (feature policy)
  "Permissions-Policy": [
    "accelerometer=()",
    "camera=()",
    "geolocation=()",
    "gyroscope=()",
    "magnetometer=()",
    "microphone=()",
    "payment=()",
    "usb=()",
  ].join(", "),

  // HSTS (apenas em produção com HTTPS)
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",

  // Cache control para APIs sensíveis
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
} as const;

/**
 * Headers para APIs públicas (menos restritivos)
 */
export const PUBLIC_API_HEADERS = {
  ...SECURITY_HEADERS,
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
} as const;

/**
 * Headers para assets estáticos
 */
export const STATIC_ASSET_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "public, max-age=31536000, immutable",
} as const;

/**
 * Aplica headers de segurança a uma resposta
 */
export function applySecurityHeaders(
  response: Response,
  options?: { csp?: boolean; nonce?: string; apiType?: "public" | "private" | "static" }
): Response {
  const headers = new Headers(response.headers);

  const headerSet = options?.apiType === "static"
    ? STATIC_ASSET_HEADERS
    : options?.apiType === "public"
      ? PUBLIC_API_HEADERS
      : SECURITY_HEADERS;

  for (const [key, value] of Object.entries(headerSet)) {
    headers.set(key, value);
  }

  // CSP
  if (options?.csp !== false) {
    headers.set("Content-Security-Policy", generateCSP(options?.nonce));
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Middleware helper para adicionar headers de segurança
 */
export function withSecurityHeaders(
  handler: (req: Request) => Promise<Response>,
  options?: { csp?: boolean; apiType?: "public" | "private" | "static" }
) {
  return async (req: Request): Promise<Response> => {
    const response = await handler(req);
    return applySecurityHeaders(response, options);
  };
}