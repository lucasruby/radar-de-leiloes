import { z } from "zod";

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url("DATABASE_URL deve ser uma URL válida do PostgreSQL"),
  DIRECT_URL: z.string().url("DIRECT_URL deve ser uma URL válida do PostgreSQL"),

  // Auth
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET deve ter pelo menos 32 caracteres"),

  // Anthropic (opcional para APIs que não usam IA)
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default("claude-3-haiku-20240307"),

  // App
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    const messages = Object.entries(errors)
      .map(([key, vals]) => `${key}: ${vals.join(", ")}`)
      .join("\n");
    throw new Error(`Variáveis de ambiente inválidas:\n${messages}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function getEnvOptional(): Env | null {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) return null;

  cachedEnv = parsed.data;
  return cachedEnv;
}

// Valida no import (lado do servidor) - apenas DATABASE_URL, DIRECT_URL, AUTH_SECRET
if (typeof window === "undefined") {
  const requiredSchema = z.object({
    DATABASE_URL: z.string().url(),
    DIRECT_URL: z.string().url(),
    AUTH_SECRET: z.string().min(32),
  });

  const parsed = requiredSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("⚠️ Variáveis de ambiente obrigatórias faltando:", parsed.error.flatten().fieldErrors);
  }
}