// Tipos compartilhados para scrapers

export interface ScrapedLot {
  source_lot_ref: string;       // ID único da fonte (ex: matrícula Caixa)
  title: string;
  description?: string;
  appraisal_value: number;      // Valor de avaliação
  minimum_bid: number;          // Valor mínimo do lance
  state: string;                // UF (2 letras)
  city: string;
  neighborhood?: string;
  address?: string;
  auction_date: Date;           // Data do leilão
  auction_modality: 'online' | 'presencial' | 'misto';
  edital_url?: string;          // Link para o edital oficial
  edital_pdf_url?: string;      // Link direto para PDF do edital
  image_url?: string;           // URL da imagem principal
  attributes: Record<string, unknown>; // Campos específicos (área, quartos, etc.)
  raw_payload: Record<string, unknown>; // Dados brutos para reprocessamento
}

export interface ScraperConfig {
  baseUrl: string;
  maxPages?: number;
  delayMs?: number;             // Delay entre requests
  timeoutMs?: number;
  userAgent?: string;
}

export interface ScraperResult {
  success: boolean;
  lots: ScrapedLot[];
  errors: ScraperError[];
  stats: {
    totalFound: number;
    totalSaved: number;
    totalErrors: number;
    durationMs: number;
  };
}

export interface ScraperError {
  step: 'list' | 'detail' | 'save' | 'pdf';
  message: string;
  url?: string;
  lotRef?: string;
  timestamp: Date;
}

export interface ScraperState {
  lastRun?: Date;
  lastSuccessRun?: Date;
  totalRuns: number;
  totalLotsSaved: number;
  lastError?: string;
}