/**
 * Zod Validation Schemas para APIs
 * Validação rigorosa de entrada para prevenir injeção e dados malformados
 */

import { z } from "zod";

// ============================================
// Schemas base reutilizáveis
// ============================================

/** String sanitizada - remove scripts, eventos, etc. */
export const sanitizedString = z.string().transform((val) => {
  // Remove tags HTML perigosas e atributos de evento
  return val
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/data:/gi, "")
    .trim();
});

/** String sanitizada com validação de tamanho */
export function sanitizedStringWithLength(min: number, max: number) {
  return z.string().min(min).max(max).transform((val) => {
    return val
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
      .replace(/on\w+\s*=/gi, "")
      .replace(/javascript:/gi, "")
      .replace(/data:/gi, "")
      .trim();
  });
}

/** Email válido */
export const emailSchema = z.string().email("Email inválido").toLowerCase().max(255);

/** Senha forte */
export const passwordSchema = z
  .string()
  .min(8, "Senha deve ter pelo menos 8 caracteres")
  .max(128, "Senha muito longa")
  .regex(/[A-Z]/, "Senha deve conter pelo menos uma letra maiúscula")
  .regex(/[a-z]/, "Senha deve conter pelo menos uma letra minúscula")
  .regex(/[0-9]/, "Senha deve conter pelo menos um número")
  .regex(/[^A-Za-z0-9]/, "Senha deve conter pelo menos um caractere especial");

/** UUID válido */
export const uuidSchema = z.string().uuid("ID inválido");

/** Número positivo */
export const positiveNumber = z.number().positive("Deve ser um número positivo");

/** Coordenadas geográficas */
export const latitudeSchema = z.number().min(-90).max(90);
export const longitudeSchema = z.number().min(-180).max(180);

/** Data ISO válida */
export const isoDateSchema = z.string().datetime({ offset: true });

/** URL segura (apenas https) */
export const safeUrlSchema = z.string().url("URL inválida").refine(
  (url) => url.startsWith("https://"),
  "Apenas URLs HTTPS são permitidas"
);

// ============================================
// Schemas para Lotes
// ============================================

export const lotAssetTypeSchema = z.enum([
  "property",
  "vehicle",
  "electronics",
  "jewelry",
  "furniture",
  "sports",
  "watches",
  "other",
]);

export const lotModalitySchema = z.enum(["online", "presencial", "hibrido"]);

export const lotStatusSchema = z.enum(["active", "closed", "upcoming", "cancelled"]);

export const lotSourceSchema = z.enum([
  "caixa",
  "detran",
  "receita",
  "tribunal",
  "vip_leiloes",
  "superbid",
  "freitas",
  "sodre",
  "zuk",
]);

/** Schema para query de busca de lotes */
export const lotSearchQuerySchema = z.object({
  q: z.string().max(200).optional(),
  asset_type: lotAssetTypeSchema.optional(),
  source: lotSourceSchema.optional(),
  state: z.string().max(2).optional(),
  city: z.string().max(100).optional(),
  min_price: z.coerce.number().positive().optional(),
  max_price: z.coerce.number().positive().optional(),
  min_discount: z.coerce.number().min(0).max(100).optional(),
  max_discount: z.coerce.number().min(0).max(100).optional(),
  sort: z.enum(["discount", "price_asc", "price_desc", "date", "score"]).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

/** Schema para criação de lote (admin/scraper) */
export const createLotSchema = z.object({
  source: lotSourceSchema,
  source_lot_ref: z.string().min(1).max(100),
  asset_type: lotAssetTypeSchema,
  title: sanitizedStringWithLength(3, 500),
  description: sanitizedStringWithLength(0, 10000).optional(),
  appraisal_value: z.number().positive().optional(),
  minimum_bid: z.number().positive(),
  discount_pct: z.number().min(0).max(100).optional(),
  state: z.string().length(2),
  city: z.string().min(1).max(100),
  neighborhood: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  auction_date: isoDateSchema,
  auction_modality: lotModalitySchema,
  edital_url: safeUrlSchema.optional(),
  image_url: safeUrlSchema.optional(),
  attributes: z.record(z.string(), z.unknown()).optional(),
  raw_payload: z.record(z.string(), z.unknown()).optional(),
});

// ============================================
// Schemas para Eventos
// ============================================

export const eventSchema = z.object({
  source: lotSourceSchema,
  source_event_ref: z.string().min(1).max(100),
  title: sanitizedStringWithLength(3, 500),
  description: sanitizedStringWithLength(0, 10000).optional(),
  image_url: safeUrlSchema.optional(),
  event_date: isoDateSchema,
  event_type: z.enum(["judicial", "extrajudicial", "venda_direta"]).optional(),
  modality: lotModalitySchema.optional(),
  location_city: z.string().max(100).optional(),
  location_state: z.string().length(2).optional(),
  location_venue: z.string().max(200).optional(),
  organizer: sanitizedStringWithLength(0, 200).optional(),
  organizer_logo: safeUrlSchema.optional(),
  status: lotStatusSchema.default("active"),
  source_url: safeUrlSchema.optional(),
  attributes: z.record(z.string(), z.unknown()).optional(),
});

// ============================================
// Schemas para Viabilidade
// ============================================

export const viabilitySchema = z.object({
  lot_id: uuidSchema,
  name: sanitizedStringWithLength(1, 100),
  desired_discount_pct: z.number().min(0).max(100),
  itbi_pct: z.number().min(0).max(10).default(3),
  registro_cost: z.number().min(0).default(0),
  condominio_debt: z.number().min(0).default(0),
  iptu_debt: z.number().min(0).default(0),
  commission_pct: z.number().min(0).max(20).default(5),
  renovation_cost: z.number().min(0).default(0),
  appraisal_pct: z.number().min(0).max(100).default(100),
});

// ============================================
// Schemas para Autenticação
// ============================================

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  remember: z.boolean().optional(),
});

export const registerSchema = z.object({
  name: sanitizedStringWithLength(2, 100).optional(),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Senhas não conferem",
  path: ["confirmPassword"],
});

// ============================================
// Schema para Scraper trigger
// ============================================

export const scraperTriggerSchema = z.object({
  source: lotSourceSchema,
  estado: z.string().length(2).optional(),
  onlyActive: z.boolean().default(true),
  maxPages: z.number().int().positive().max(100).optional(),
});

// ============================================
// Helper para validar e sanitizar
// ============================================

/**
 * Valida dados contra schema e retorna resultado tipado
 */
export function validateSchema<T extends z.ZodTypeAny>(
  schema: T,
  data: unknown
): { success: true; data: z.infer<T> } | { success: false; errors: z.ZodError } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, errors: result.error };
}

/**
 * Middleware helper para validar body da requisição
 */
export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return async (req: Request): Promise<{ success: true; data: z.infer<T> } | Response> => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Body inválido - JSON malformado" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const result = validateSchema(schema, body);
    if (!result.success) {
      return new Response(
        JSON.stringify({
          error: "Dados de entrada inválidos",
          details: result.errors.flatten().fieldErrors,
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    return { success: true, data: result.data };
  };
}

/**
 * Middleware helper para validar query params
 */
export function validateQuery<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request): { success: true; data: z.infer<T> } | Response => {
    const url = new URL(req.url);
    const query: Record<string, string> = {};
    url.searchParams.forEach((value, key) => {
      query[key] = value;
    });

    const result = validateSchema(schema, query);
    if (!result.success) {
      return new Response(
        JSON.stringify({
          error: "Parâmetros de query inválidos",
          details: result.errors.flatten().fieldErrors,
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    return { success: true, data: result.data };
  };
}