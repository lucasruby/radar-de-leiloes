/**
 * Universal Scraper - Main Export
 * Exporta todas as funcionalidades do scraper universal
 */

// Types
export * from "./types";

// Config
export { loadSiteConfig, listAvailableSites, saveSiteTemplate, createSiteTemplate } from "./config";

// Engine
export { UniversalScraperEngine, runUniversalScraper } from "./engine";

// Image Handler
export { ImageHandler, getDefaultImageHandler } from "./image-handler";

// Extractors
export { LLMExtractor, getExtractor } from "./extractors";

// Re-export para compatibilidade
export type {
  SiteConfig,
  ScrapedEvent,
  ScrapedLot,
  ScrapedResult,
  ScrapedError,
  ScraperRunOptions,
  ScraperProgress,
  Logger,
} from "./types";

export type {
  ImageConfig,
  RateLimitConfig,
  DiscoveryConfig,
  ListingConfig,
  DetailConfig,
  AuthConfig,
} from "./types";