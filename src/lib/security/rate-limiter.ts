/**
 * Rate Limiter para APIs
 * Implementação em memória com limpeza automática
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}

class MemoryRateLimiter {
  private store: Map<string, RateLimitEntry> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Limpeza periódica a cada 5 minutos
    this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.resetAt < now) {
        this.store.delete(key);
      }
    }
  }

  check(key: string, config: RateLimitConfig): { allowed: boolean; remaining: number; resetAt: number } {
    const now = Date.now();
    const prefixedKey = `${config.keyPrefix || "api"}:${key}`;
    const entry = this.store.get(prefixedKey);

    if (!entry || entry.resetAt < now) {
      // Nova janela
      const resetAt = now + config.windowMs;
      this.store.set(prefixedKey, { count: 1, resetAt });
      return { allowed: true, remaining: config.maxRequests - 1, resetAt };
    }

    if (entry.count >= config.maxRequests) {
      return { allowed: false, remaining: 0, resetAt: entry.resetAt };
    }

    entry.count++;
    return { allowed: true, remaining: config.maxRequests - entry.count, resetAt: entry.resetAt };
  }

  reset(key: string, keyPrefix?: string): void {
    const prefixedKey = `${keyPrefix || "api"}:${key}`;
    this.store.delete(prefixedKey);
  }

  shutdown(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.store.clear();
  }
}

// Instância singleton
export const rateLimiter = new MemoryRateLimiter();

// Configurações padrão por tipo de endpoint
export const RATE_LIMIT_CONFIGS = {
  // APIs públicas de leitura
  publicRead: { windowMs: 60 * 1000, maxRequests: 60, keyPrefix: "public-read" },
  // APIs de escrita/criação
  write: { windowMs: 60 * 1000, maxRequests: 10, keyPrefix: "write" },
  // Autenticação
  auth: { windowMs: 15 * 60 * 1000, maxRequests: 5, keyPrefix: "auth" },
  // Scrapers
  scraper: { windowMs: 60 * 1000, maxRequests: 5, keyPrefix: "scraper" },
  // Busca
  search: { windowMs: 60 * 1000, maxRequests: 30, keyPrefix: "search" },
  // Imagens
  images: { windowMs: 60 * 1000, maxRequests: 100, keyPrefix: "images" },
} as const;

export type RateLimitConfigName = keyof typeof RATE_LIMIT_CONFIGS;

/**
 * Helper para aplicar rate limiting em API routes
 */
export function createRateLimiter(configName: RateLimitConfigName) {
  const config = RATE_LIMIT_CONFIGS[configName];
  return (key: string) => rateLimiter.check(key, config);
}

/**
 * Middleware helper para Next.js API routes
 */
export function withRateLimit(
  handler: (req: Request) => Promise<Response>,
  configName: RateLimitConfigName,
  getKey: (req: Request) => string
) {
  const config = RATE_LIMIT_CONFIGS[configName];

  return async (req: Request): Promise<Response> => {
    const key = getKey(req);
    const result = rateLimiter.check(key, config);

    if (!result.allowed) {
      return new Response(
        JSON.stringify({ error: "Rate limit exceeded", retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000) }),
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

    const response = await handler(req);

    // Adiciona headers de rate limit na resposta
    const newHeaders = new Headers(response.headers);
    newHeaders.set("X-RateLimit-Limit", config.maxRequests.toString());
    newHeaders.set("X-RateLimit-Remaining", result.remaining.toString());
    newHeaders.set("X-RateLimit-Reset", Math.ceil(result.resetAt / 1000).toString());

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: newHeaders,
    });
  };
}