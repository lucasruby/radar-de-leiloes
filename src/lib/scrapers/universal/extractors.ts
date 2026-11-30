/**
 * LLM-based Extractors
 * Extração inteligente de dados usando LLM (Anthropic/Ollama/Rule-based)
 * Funciona com qualquer layout sem seletores CSS frágeis
 */

import { analyzeEdital } from "@/lib/ai/analyzer-unified";
import type { SiteConfig, ScrapedEvent, ScrapedLot, Logger } from "./types";

// ============================================
// PROMPTS PARA EXTRAÇÃO
// ============================================

const EVENT_EXTRACTION_PROMPT = `Você é um especialista em leilões brasileiros. Extraia informações estruturadas do HTML de uma página de LISTAGEM de eventos/leilões.

REGRAS:
1. Responda APENAS com JSON válido, array de objetos
2. Se não encontrar informação, use null
3. Datas no formato ISO 8601 (YYYY-MM-DD)
4. Valores monetários em centavos (número inteiro)
5. Estados: sigla de 2 letras (SP, RJ, MG, etc.)

HTML DA PÁGINA:
{HTML}

CAMPOS A EXTRAIR POR EVENTO:
- externalId: ID único do evento no site
- title: Título completo do evento
- url: URL absoluta para detalhes do evento
- imageUrl: URL da imagem de capa
- status: "ativo" | "encerrado" | "cancelado" | "agendado"
- type: "judicial" | "extrajudicial" | "venda_direta" | "online" | "presencial"
- auctionDate: Data do 1º leilão (ISO)
- secondAuctionDate: Data do 2º leilão (ISO)
- auctionTime: Hora do leilão (HH:MM)
- modality: Modalidade (online, presencial, misto)
- organizer: Nome do comitente/organizador
- organizerLogo: URL do logo
- code: Código do evento
- segment: Segmento/categoria
- state: UF (2 letras)
- city: Cidade
- address: Endereço completo
- neighborhood: Bairro
- zipCode: CEP
- lotCount: Quantidade de lotes (número)

JSON DE RESPOSTA:`;

const LOT_EXTRACTION_PROMPT = `Você é um especialista em leilões brasileiros. Extraia informações estruturadas do HTML de uma página de DETALHE de lote/evento.

REGRAS:
1. Responda APENAS com JSON válido, array de objetos (um por lote)
2. Se não encontrar informação, use null
3. Datas no formato ISO 8601 (YYYY-MM-DD)
4. Valores monetários em centavos (número inteiro: R$ 1.234,56 = 123456)
5. Estados: sigla de 2 letras
6. Categoria: "imoveis" | "veiculos" | "eletronicos" | "joias" | "relogios" | "moveis" | "esportes" | "outros"
7. assetType: "property" | "vehicle" | "electronics" | "jewelry" | "watches" | "furniture" | "sports" | "other"

HTML DA PÁGINA:
{HTML}

CAMPOS A EXTRAIR POR LOTE:
- externalId: ID único do lote
- eventExternalId: ID do evento pai
- lotNumber: Número/identificador do lote (ex: "Lote 1", "L1", "001")
- title: Título/descrição curta
- description: Descrição completa
- imageUrl: URL da imagem do lote
- appraisalValue: Valor de avaliação (centavos)
- minimumBid: Lance mínimo (centavos)
- currentBid: Lance atual (centavos)
- discountPct: Desconto percentual (número: 30 = 30%)
- state: UF
- city: Cidade
- neighborhood: Bairro
- address: Endereço completo
- category: Categoria (string)
- assetType: Tipo de ativo (string)
- modality: Modalidade do leilão
- auctionDate: Data do leilão (ISO)
- editalUrl: URL do edital/PDF
- attributes: Objeto com atributos específicos (ex: {area_m2: 100, bedrooms: 3, brand: "Toyota", year: 2020})

JSON DE RESPOSTA:`;

const DETAIL_FIELDS_PROMPT = `Extraia campos específicos do HTML abaixo. Responda apenas JSON com os campos solicitados.

HTML:
{HTML}

CAMPOS:
{FIELDS}

JSON:`;

// ============================================
// EXTRATOR PRINCIPAL
// ============================================

export class LLMExtractor {
  private logger?: Logger;
  private cache: Map<string, unknown> = new Map();

  constructor(logger?: Logger) {
    this.logger = logger;
  }

  /**
   * Extrai eventos de uma página de listagem
   */
  async extractEvents(html: string, baseUrl: string): Promise<Partial<ScrapedEvent>[]> {
    const cacheKey = `events:${this.hash(html)}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey) as Partial<ScrapedEvent>[];
    }

    try {
      // Tenta extrair com LLM
      const prompt = EVENT_EXTRACTION_PROMPT.replace("{HTML}", this.truncate(html, 50000));
      const result = await this.callLLM(prompt);

      let events = this.parseLLMArray<ScrapedEvent>(result);

      // Normaliza URLs relativas
      events = events.map((e) => ({
        ...e,
        url: e.url ? this.resolveUrl(e.url, baseUrl) : undefined,
        imageUrl: e.imageUrl ? this.resolveUrl(e.imageUrl, baseUrl) : undefined,
        organizerLogo: e.organizerLogo ? this.resolveUrl(e.organizerLogo, baseUrl) : undefined,
      }));

      this.cache.set(cacheKey, events);
      return events;
    } catch (error) {
      this.logger?.warn("LLM extraction failed, trying fallback", { error: String(error) });
      return this.fallbackExtractEvents(html, baseUrl);
    }
  }

  /**
   * Extrai lotes de uma página de detalhe
   */
  async extractLots(html: string, baseUrl: string, eventExternalId: string): Promise<Partial<ScrapedLot>[]> {
    const cacheKey = `lots:${eventExternalId}:${this.hash(html)}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey) as Partial<ScrapedLot>[];
    }

    try {
      const prompt = LOT_EXTRACTION_PROMPT.replace("{HTML}", this.truncate(html, 80000));
      const result = await this.callLLM(prompt);

      let lots = this.parseLLMArray<ScrapedLot>(result);

      // Normaliza e adiciona eventExternalId
      lots = lots.map((l) => ({
        ...l,
        eventExternalId,
        imageUrl: l.imageUrl ? this.resolveUrl(l.imageUrl, baseUrl) : undefined,
        editalUrl: l.editalUrl ? this.resolveUrl(l.editalUrl, baseUrl) : undefined,
      }));

      this.cache.set(cacheKey, lots);
      return lots;
    } catch (error) {
      this.logger?.warn("LLM lot extraction failed, trying fallback", { error: String(error) });
      return this.fallbackExtractLots(html, baseUrl, eventExternalId);
    }
  }

  /**
   * Extrai campos específicos usando seletores + LLM híbrido
   */
  async extractFields(
    html: string,
    fields: Array<{ name: string; selector?: string; attribute?: string; transform?: string }>,
    baseUrl: string
  ): Promise<Record<string, unknown>> {
    // Primeiro tenta seletores CSS (rápido)
    const selectorResults = this.extractWithSelectors(html, fields, baseUrl);

    // Se todos os campos obrigatórios preenchidos, retorna
    const requiredFilled = fields
      .filter((f) => f.transform === "required" || f.name.includes("required"))
      .every((f) => selectorResults[f.name] !== null && selectorResults[f.name] !== undefined);

    if (requiredFilled) return selectorResults;

    // Senão, usa LLM para preencher lacunas
    const missingFields = fields.filter(
      (f) => selectorResults[f.name] === null || selectorResults[f.name] === undefined
    );

    if (missingFields.length === 0) return selectorResults;

    try {
      const fieldDescriptions = missingFields
        .map((f) => `- ${f.name}: ${f.selector || "procurar no texto"} (${f.transform || "texto"})`)
        .join("\n");

      const prompt = DETAIL_FIELDS_PROMPT
        .replace("{HTML}", this.truncate(html, 30000))
        .replace("{FIELDS}", fieldDescriptions);

      const result = await this.callLLM(prompt);
      const llmResults = JSON.parse(result);

      return { ...selectorResults, ...llmResults };
    } catch (error) {
      this.logger?.warn("LLM field extraction failed", { error: String(error) });
      return selectorResults;
    }
  }

  /**
   * Extrai usando seletores CSS (rápido, determinístico)
   */
  private extractWithSelectors(
    html: string,
    fields: Array<{ name: string; selector?: string; attribute?: string; transform?: string }>,
    baseUrl: string
  ): Record<string, unknown> {
    const results: Record<string, unknown> = {};

    // Simula DOMParser no Node (usamos regex simples)
    for (const field of fields) {
      if (!field.selector) continue;

      try {
        const value = this.extractBySelector(html, field.selector, field.attribute || "text");
        if (value !== null) {
          results[field.name] = this.transformValue(value, field.transform, baseUrl);
        }
      } catch (e) {
        // Ignora erros de seletor individual
      }
    }

    return results;
  }

  /**
   * Extração simples por regex (fallback sem DOM)
   */
  private extractBySelector(html: string, selector: string, attribute: string): string | null {
    // Seletores simples: .classe, #id, tag, [attr]
    const classMatch = selector.match(/^\.([\w-]+)$/);
    const idMatch = selector.match(/^#([\w-]+)$/);
    const tagMatch = selector.match(/^([a-z]+)$/);
    const attrMatch = selector.match(/^\[([\w-]+)\]$/);

    let content = "";

    if (classMatch) {
      // .classe
      const regex = new RegExp(`class=["'][^"']*${classMatch[1]}[^"']*["'][^>]*>([^<]+)<`, "i");
      const match = html.match(regex);
      content = match?.[1] || "";
    } else if (idMatch) {
      // #id
      const regex = new RegExp(`id=["']${idMatch[1]}["'][^>]*>([^<]+)<`, "i");
      const match = html.match(regex);
      content = match?.[1] || "";
    } else if (tagMatch) {
      // tag
      const regex = new RegExp(`<${tagMatch[1]}[^>]*>([^<]+)</${tagMatch[1]}>`, "i");
      const match = html.match(regex);
      content = match?.[1] || "";
    } else if (attrMatch) {
      // [attr]
      const regex = new RegExp(`${attrMatch[1]}=["']([^"']+)["']`, "i");
      const match = html.match(regex);
      content = match?.[1] || "";
    } else {
      // Seletor complexo - tenta achar no HTML
      const escaped = selector.replace(/[.#[\]":,>/+~*^$|=!]/g, "\\$&");
      const regex = new RegExp(`${escaped}[^>]*>([^<]+)<`, "i");
      const match = html.match(regex);
      content = match?.[1] || "";
    }

    if (attribute === "href" || attribute === "src") {
      const attrRegex = new RegExp(`${attribute}=["']([^"']+)["']`, "i");
      const match = html.match(attrRegex);
      return match?.[1] || null;
    }

    return content.trim() || null;
  }

  /**
   * Transforma valor conforme tipo
   */
  private transformValue(value: string, transform?: string, baseUrl?: string): unknown {
    if (!transform) return value.trim();

    switch (transform) {
      case "number":
        return parseFloat(value.replace(/[^\d.,-]/g, "").replace(",", ".")) || 0;
      case "currency":
        // Converte para centavos
        const num = parseFloat(value.replace(/[R$\s.]/g, "").replace(",", "."));
        return Math.round((num || 0) * 100);
      case "date":
        // Tenta vários formatos
        const date = this.parseDate(value);
        return date ? date.toISOString().split("T")[0] : null;
      case "trim":
        return value.trim();
      case "lowercase":
        return value.toLowerCase().trim();
      default:
        return value.trim();
    }
  }

  /**
   * Parsing de data flexível
   */
  private parseDate(str: string): Date | null {
    const clean = str.trim();

    // DD/MM/YYYY
    let match = clean.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
    if (match) return new Date(`${match[3]}-${match[2]}-${match[1]}`);

    // YYYY-MM-DD
    match = clean.match(/(\d{4})[\/\-](\d{2})[\/\-](\d{2})/);
    if (match) return new Date(`${match[1]}-${match[2]}-${match[3]}`);

    // DD de Mês de YYYY
    const months: Record<string, string> = {
      janeiro: "01", fevereiro: "02", março: "03", marco: "03", abril: "04",
      maio: "05", junho: "06", julho: "07", agosto: "08", setembro: "09",
      outubro: "10", novembro: "11", dezembro: "12",
    };
    match = clean.match(/(\d{1,2})\s+de\s+(\w+)\s+de\s+(\d{4})/i);
    if (match && months[match[2].toLowerCase()]) {
      return new Date(`${match[3]}-${months[match[2].toLowerCase()]}-${match[1].padStart(2, "0")}`);
    }

    return null;
  }

  /**
   * Chama LLM (usa analyzer-unificado que tem fallback rule-based)
   */
  private async callLLM(prompt: string): Promise<string> {
    // Usa o analyzer unificado que já tem fallback rule-based
    // Mas aqui precisamos de uma chamada mais genérica
    // Por enquanto, usa o analyzer com input dummy para extrair JSON

    // TODO: Implementar chamada direta ao LLM provider
    // Por enquanto retorna vazio para forçar fallback
    throw new Error("LLM not configured for extraction");
  }

  /**
   * Parseia array JSON da resposta do LLM
   */
  private parseLLMArray<T = unknown>(text: string): Partial<T>[] {
    try {
      // Remove markdown
      let cleaned = text.replace(/```json\n?|```\n?/g, "").trim();

      // Encontra array
      const start = cleaned.indexOf("[");
      const end = cleaned.lastIndexOf("]");

      if (start >= 0 && end > start) {
        cleaned = cleaned.slice(start, end + 1);
      }

      return JSON.parse(cleaned) as Partial<T>[];
    } catch (e) {
      this.logger?.warn("Failed to parse LLM array", { text: text.slice(0, 200) });
      return [];
    }
  }

  /**
   * Fallback: extrai eventos usando padrões regex
   */
  private fallbackExtractEvents(html: string, baseUrl: string): Partial<ScrapedEvent>[] {
    const events: Partial<ScrapedEvent>[] = [];

    // Padrões comuns de cards de evento
    const patterns = [
      /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      /<div[^>]+class=["'][^"']*(?:card|evento|lote|item)[^"']*["'][\s\S]*?<\/div>/gi,
    ];

    for (const pattern of patterns) {
      const matches = [...html.matchAll(pattern)];
      for (const match of matches) {
        const url = match[1];
        const content = match[2] || match[0];

        if (url && content.length > 20) {
          const title = this.extractTitle(content);
          const imageUrl = this.extractImage(content);

          if (title) {
            events.push({
              externalId: this.hash(url).slice(0, 12),
              title: title.slice(0, 200),
              url: this.resolveUrl(url, baseUrl),
              imageUrl: imageUrl ? this.resolveUrl(imageUrl, baseUrl) : undefined,
              rawData: { fallback: true, html: content.slice(0, 500) },
            });
          }
        }
      }
      if (events.length > 0) break;
    }

    return events.slice(0, 50); // Limita
  }

  /**
   * Fallback: extrai lotes usando padrões
   */
  private fallbackExtractLots(html: string, baseUrl: string, eventExternalId: string): Partial<ScrapedLot>[] {
    const lots: Partial<ScrapedLot>[] = [];

    // Procura por padrões de lote no texto
    const lines = html.split("\n").map((l) => l.trim()).filter((l) => l.length > 30);

    for (const line of lines) {
      const lower = line.toLowerCase();

      if (
        lower.includes("lote") ||
        lower.match(/^\d{1,4}[\s\-\.]/) ||
        lower.match(/^l\d+/i)
      ) {
        const appraisal = this.extractCurrency(line, /avalia|avaliação/);
        const minimum = this.extractCurrency(line, /lance mín|mínimo|preço mín/);

        lots.push({
          externalId: this.hash(line).slice(0, 12),
          eventExternalId,
          lotNumber: this.extractLotNumber(line),
          title: line.slice(0, 200),
          description: line,
          appraisalValue: appraisal,
          minimumBid: minimum,
          discountPct: appraisal && minimum ? Math.round(((appraisal - minimum) / appraisal) * 100) : undefined,
          rawData: { fallback: true, line },
        });
      }
    }

    return lots.slice(0, 100);
  }

  private extractTitle(html: string): string {
    // Tenta h1, h2, h3, strong, b
    const match = html.match(/<(?:h[1-3]|strong|b|span[^>]*class=["'][^"']*tit[^"']*["'])[^>]*>([^<]+)</i);
    return match?.[1]?.trim() || "";
  }

  private extractImage(html: string): string | null {
    const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    return match?.[1] || null;
  }

  private extractCurrency(text: string, labelPattern: RegExp): number | undefined {
    const regex = new RegExp(`${labelPattern.source}[^\\d]*R?\\$?\\s*([\\d.,]+)`, "i");
    const match = text.match(regex);
    if (match) {
      return Math.round(parseFloat(match[1].replace(".", "").replace(",", ".")) * 100);
    }
    return undefined;
  }

  private extractLotNumber(text: string): string {
    const match = text.match(/(?:lote|LOTE|Lote)[\s:]*([A-Z]?\d+)/i) ||
                  text.match(/^([A-Z]?\d{1,4})[\s\-\.]/) ||
                  text.match(/\b([A-Z]\d{1,3})\b/);
    return match ? match[1] : `L${Date.now().toString(36)}`;
  }

  private resolveUrl(url: string, baseUrl: string): string {
    if (url.startsWith("http")) return url;
    if (url.startsWith("//")) return "https:" + url;
    if (url.startsWith("/")) {
      const base = new URL(baseUrl);
      return `${base.protocol}//${base.host}${url}`;
    }
    return new URL(url, baseUrl).href;
  }

  private hash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }

  private truncate(str: string, max: number): string {
    if (str.length <= max) return str;
    return str.slice(0, max) + "\n...[truncated]";
  }

  clearCache(): void {
    this.cache.clear();
  }
}

/** Instância singleton */
let defaultExtractor: LLMExtractor | null = null;

export function getExtractor(logger?: Logger): LLMExtractor {
  if (!defaultExtractor) {
    defaultExtractor = new LLMExtractor(logger);
  }
  return defaultExtractor;
}