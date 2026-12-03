/**
 * Sanitização de HTML com DOMPurify
 * Previne XSS em conteúdo renderizado do lado do cliente
 */

import DOMPurify from "dompurify";
import { JSDOM } from "jsdom";

// Configuração DOMPurify para Node.js (SSR)
const window = new JSDOM("").window;
const purify = DOMPurify(window);

// Configuração padrão - permite apenas tags seguras
const DEFAULT_CONFIG = {
  // Tags permitidas
  ALLOWED_TAGS: [
    "p", "br", "strong", "em", "u", "s", "b", "i",
    "ul", "ol", "li",
    "h1", "h2", "h3", "h4", "h5", "h6",
    "blockquote", "pre", "code",
    "a", "img",
    "table", "thead", "tbody", "tr", "th", "td",
    "div", "span",
  ],
  // Atributos permitidos
  ALLOWED_ATTR: [
    "href", "title", "target", "rel",
    "src", "alt", "width", "height",
    "class", "id",
  ],
  // Permite links apenas com http/https/mailto
  ALLOWED_URI_REGEXP: /^(?:https?|mailto|tel):/i,
  // Mantém comentários? Não
  KEEP_CONTENT: true,
  // Remove tags vazias
  REMOVE_EMPTY: true,
};

// Configuração estrita - apenas texto básico
const STRICT_CONFIG = {
  ALLOWED_TAGS: ["p", "br", "strong", "em", "b", "i"],
  ALLOWED_ATTR: [],
  KEEP_CONTENT: true,
};

/**
 * Sanitiza HTML para exibição segura
 */
export function sanitizeHtml(html: string, strict = false): string {
  if (!html || typeof html !== "string") return "";

  const config = strict ? STRICT_CONFIG : DEFAULT_CONFIG;
  return purify.sanitize(html, config);
}

/**
 * Sanitiza texto puro (remove qualquer HTML)
 */
export function sanitizeText(text: string): string {
  if (!text || typeof text !== "string") return "";
  return purify.sanitize(text, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}

/**
 * Sanitiza URL para href/src
 */
export function sanitizeUrl(url: string): string {
  if (!url || typeof url !== "string") return "";

  // Apenas URLs http/https ou relativas seguras
  const sanitized = purify.sanitize(url, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    ALLOWED_URI_REGEXP: /^(?:https?):/i,
  });

  // Verifica se é URL válida
  try {
    new URL(sanitized);
    return sanitized;
  } catch {
    // Se for URL relativa, verifica se não tem protocolos perigosos
    if (sanitized.startsWith("/") || sanitized.startsWith("./") || sanitized.startsWith("../")) {
      return sanitized.replace(/[<>"']/g, "");
    }
    return "";
  }
}

/**
 * Sanitiza atributos de elemento
 */
export function sanitizeAttributes(attrs: Record<string, string>): Record<string, string> {
  const allowedAttrs = ["href", "title", "target", "rel", "src", "alt", "width", "height", "class", "id"];
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(attrs)) {
    if (allowedAttrs.includes(key.toLowerCase())) {
      result[key] = purify.sanitize(value, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
    }
  }

  return result;
}

/**
 * Sanitiza conteúdo de rich text (para descrições de lotes, etc.)
 */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, false);
}

/**
 * Sanitiza entrada de usuário para busca/filtros
 */
export function sanitizeSearchInput(input: string): string {
  if (!input || typeof input !== "string") return "";

  // Remove caracteres especiais perigosos para SQL/NoSQL injection
  return input
    .replace(/[\$\{\}\[\]\(\)\\]/g, "") // Remove chars de template/NoSQL
    .replace(/['";]/g, "") // Remove aspas e ponto-e-vírgula
    .replace(/--/g, "") // Remove comentários SQL
    .replace(/\/\*/g, "") // Remove início comentário SQL
    .replace(/\*\//g, "") // Remove fim comentário SQL
    .trim()
    .slice(0, 200); // Limita tamanho
}

/**
 * Valida e sanitiza ID (UUID, CUID, etc.)
 */
export function sanitizeId(id: string): string | null {
  if (!id || typeof id !== "string") return null;

  // Apenas alfanuméricos, hífens e underscores
  const sanitized = id.replace(/[^a-zA-Z0-9-_]/g, "");

  // Valida formato básico (pelo menos 10 chars para UUID/CUID)
  if (sanitized.length < 10 || sanitized.length > 50) return null;

  return sanitized;
}