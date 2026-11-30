/**
 * Universal Scraper Config Loader
 * Carrega configs de sites a partir de arquivos JSON
 */

import * as fs from "fs";
import * as path from "path";
import type { SiteConfig } from "./types";

const SITES_DIR = path.join(process.cwd(), "src", "lib", "scrapers", "universal", "sites");

const configCache = new Map<string, SiteConfig>();

/**
 * Carrega configuração de um site
 */
export function loadSiteConfig(siteId: string): SiteConfig {
  // Verifica cache
  if (configCache.has(siteId)) {
    return configCache.get(siteId)!;
  }

  // Tenta carregar do arquivo JSON
  const configPath = path.join(SITES_DIR, `${siteId}.json`);

  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuração do site "${siteId}" não encontrada em ${configPath}`);
  }

  try {
    const content = fs.readFileSync(configPath, "utf-8");
    const config = JSON.parse(content) as SiteConfig;

    // Validações básicas
    validateConfig(config, siteId);

    // Substitui variáveis de ambiente
    const resolvedConfig = resolveEnvVars(config);

    // Cache
    configCache.set(siteId, resolvedConfig);
    return resolvedConfig;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`JSON inválido em ${configPath}: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Lista todos os sites disponíveis
 */
export function listAvailableSites(): string[] {
  if (!fs.existsSync(SITES_DIR)) {
    return [];
  }

  return fs
    .readdirSync(SITES_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(".json", ""));
}

/**
 * Valida configuração mínima
 */
function validateConfig(config: SiteConfig, siteId: string): void {
  const required = ["id", "name", "baseUrl", "source", "discovery", "listing", "detail"];

  for (const field of required) {
    if (!(field in config)) {
      throw new Error(`Campo obrigatório "${field}" ausente no config de ${siteId}`);
    }
  }

  if (config.id !== siteId) {
    throw new Error(`ID no config (${config.id}) não corresponde ao arquivo (${siteId})`);
  }

  if (!config.discovery?.strategy || !config.discovery?.startUrls?.length) {
    throw new Error(`Discovery inválido no config de ${siteId}`);
  }

  if (!config.listing?.itemSelector || !config.listing?.fields?.length) {
    throw new Error(`Listing inválido no config de ${siteId}`);
  }

  if (!config.detail?.fields?.length) {
    throw new Error(`Detail inválido no config de ${siteId}`);
  }
}

/**
 * Resolve variáveis de ambiente no config (ex: ${ENV_VAR})
 */
function resolveEnvVars(config: SiteConfig): SiteConfig {
  const str = JSON.stringify(config);
  const resolved = str.replace(/\$\{([^}]+)\}/g, (_, varName) => {
    const value = process.env[varName];
    if (value === undefined) {
      console.warn(`[Config] Variável de ambiente ${varName} não definida`);
      return "";
    }
    return value;
  });
  return JSON.parse(resolved);
}

/**
 * Limpa cache (útil para testes)
 */
export function clearConfigCache(): void {
  configCache.clear();
}

/**
 * Cria config padrão para um novo site (template)
 */
export function createSiteTemplate(siteId: string): SiteConfig {
  return {
    id: siteId,
    name: siteId.charAt(0).toUpperCase() + siteId.slice(1),
    baseUrl: `https://www.${siteId}.com.br`,
    source: siteId,
    auth: { type: "none" },
    discovery: {
      strategy: "pagination",
      startUrls: [`https://www.${siteId}.com.br/leiloes`],
      pagination: {
        type: "query_param",
        paramName: "page",
        startValue: 1,
        maxPages: 10,
      },
    },
    listing: {
      itemSelector: ".lote-item, .card-lote, .item-leilao, [data-lote]",
      goToDetail: true,
      detailDelayMs: 1000,
      fields: [
        { name: "externalId", selector: "[data-id], [data-lote-id]", attribute: "data-id" },
        { name: "title", selector: "h3, .titulo, .lote-titulo", attribute: "text" },
        { name: "url", selector: "a[href]", attribute: "href" },
        { name: "imageUrl", selector: "img", attribute: "src" },
        { name: "appraisalValue", selector: ".valor-avaliacao, .avaliacao", attribute: "text", transform: "currency" },
        { name: "minimumBid", selector: ".lance-minimo, .valor-minimo", attribute: "text", transform: "currency" },
        { name: "state", selector: ".estado, .uf", attribute: "text" },
        { name: "city", selector: ".cidade", attribute: "text" },
      ],
    },
    detail: {
      containerSelector: ".detalhes-lote, .lote-detalhe, main",
      fields: [
        { name: "description", selector: ".descricao, .detalhes, .conteudo", attribute: "text" },
        { name: "appraisalValue", selector: ".valor-avaliacao", attribute: "text", transform: "currency" },
        { name: "minimumBid", selector: ".lance-minimo", attribute: "text", transform: "currency" },
        { name: "currentBid", selector: ".lance-atual", attribute: "text", transform: "currency" },
        { name: "editalUrl", selector: "a[href*='edital'], a[href*='pdf']", attribute: "href" },
        { name: "address", selector: ".endereco, .localizacao", attribute: "text" },
        { name: "neighborhood", selector: ".bairro", attribute: "text" },
        { name: "modality", selector: ".modalidade, .tipo-leilao", attribute: "text" },
        { name: "auctionDate", selector: ".data-leilao", attribute: "text", transform: "date" },
      ],
      lots: {
        strategy: "dom",
        containerSelector: ".lotes-container, .lista-lotes",
        itemSelector: ".lote-item, .item-lote",
        fields: [
          { name: "externalId", selector: "[data-id]", attribute: "data-id" },
          { name: "lotNumber", selector: ".numero-lote, .lote-numero", attribute: "text" },
          { name: "title", selector: ".titulo-lote", attribute: "text" },
          { name: "description", selector: ".descricao-lote", attribute: "text" },
          { name: "imageUrl", selector: "img", attribute: "src" },
          { name: "appraisalValue", selector: ".avaliacao", attribute: "text", transform: "currency" },
          { name: "minimumBid", selector: ".minimo", attribute: "text", transform: "currency" },
        ],
      },
    },
    images: {
      cacheDir: ".cache/images",
      maxSizeBytes: 10 * 1024 * 1024,
      allowedFormats: ["jpg", "jpeg", "png", "webp"],
      parallelDownloads: 3,
      timeoutMs: 15000,
      optimize: { maxWidth: 1920, maxHeight: 1080, quality: 80, format: "webp" },
    },
    rateLimit: {
      requestsPerWindow: 30,
      windowMs: 60000,
      delayMs: 2000,
    },
  };
}

/**
 * Salva template em arquivo (para criar novo site)
 */
export function saveSiteTemplate(siteId: string): string {
  const template = createSiteTemplate(siteId);
  const filePath = path.join(SITES_DIR, `${siteId}.json`);

  if (!fs.existsSync(SITES_DIR)) {
    fs.mkdirSync(SITES_DIR, { recursive: true });
  }

  fs.writeFileSync(filePath, JSON.stringify(template, null, 2));
  return filePath;
}