// Classe base para scrapers com funcionalidades comuns

import { ScraperConfig, ScrapedLot, ScraperError, ScraperResult, ScraperState } from './types';
import { db } from '@/lib/db';
import { calculateDiscountPct } from '@/lib/utils';

export abstract class BaseScraper {
  protected config: ScraperConfig;
  protected errors: ScraperError[] = [];
  protected startTime: number = 0;

  constructor(config: ScraperConfig) {
    this.config = {
      maxPages: 50,
      delayMs: 2000,
      timeoutMs: 30000,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      ...config,
    };
  }

  abstract getSourceName(): string;
  abstract scrapeListPage(page: number): Promise<ScrapedLot[]>;
  abstract scrapeDetailPage(url: string): Promise<Partial<ScrapedLot>>;
  abstract getListPageUrl(page: number): string;

  protected async delay(ms?: number): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, ms ?? this.config.delayMs));
  }

  protected addError(step: ScraperError['step'], message: string, url?: string, lotRef?: string): void {
    this.errors.push({
      step,
      message,
      url,
      lotRef,
      timestamp: new Date(),
    });
    console.error(`[${this.getSourceName()}] [${step}] ${message}`, url ? `(${url})` : '');
  }

  protected async saveLot(lot: ScrapedLot): Promise<boolean> {
    try {
      const discountPct = calculateDiscountPct(lot.appraisal_value, lot.minimum_bid);

      await db.lot.upsert({
        where: {
          source_source_lot_ref: {
            source: this.getSourceName(),
            source_lot_ref: lot.source_lot_ref,
          },
        },
        update: {
          title: lot.title,
          description: lot.description,
          appraisal_value: lot.appraisal_value,
          minimum_bid: lot.minimum_bid,
          discount_pct: discountPct,
          state: lot.state,
          city: lot.city,
          neighborhood: lot.neighborhood,
          address: lot.address,
          auction_date: lot.auction_date,
          auction_modality: lot.auction_modality,
          edital_url: lot.edital_url,
          image_url: lot.image_url,
          attributes: lot.attributes as any,
          raw_payload: lot.raw_payload as any,
          updated_at: new Date(),
        },
        create: {
          source: this.getSourceName(),
          source_lot_ref: lot.source_lot_ref,
          asset_type: 'property',
          title: lot.title,
          description: lot.description,
          appraisal_value: lot.appraisal_value,
          minimum_bid: lot.minimum_bid,
          discount_pct: discountPct,
          state: lot.state,
          city: lot.city,
          neighborhood: lot.neighborhood,
          address: lot.address,
          auction_date: lot.auction_date,
          auction_modality: lot.auction_modality,
          edital_url: lot.edital_url,
          image_url: lot.image_url,
          attributes: lot.attributes as any,
          raw_payload: lot.raw_payload as any,
        },
      });
      return true;
    } catch (error) {
      this.addError('save', `Erro ao salvar lote ${lot.source_lot_ref}: ${error}`, undefined, lot.source_lot_ref);
      return false;
    }
  }

  async run(maxPages?: number): Promise<ScraperResult> {
    this.startTime = Date.now();
    this.errors = [];
    const lots: ScrapedLot[] = [];
    let savedCount = 0;

    const totalPages = maxPages ?? this.config.maxPages ?? 50;

    console.log(`[${this.getSourceName()}] Iniciando scraping (máx ${totalPages} páginas)...`);

    for (let page = 1; page <= totalPages; page++) {
      try {
        console.log(`[${this.getSourceName()}] Processando página ${page}/${totalPages}...`);
        const pageLots = await this.scrapeListPage(page);

        if (pageLots.length === 0) {
          console.log(`[${this.getSourceName()}] Nenhum lote na página ${page}, parando.`);
          break;
        }

        for (const lot of pageLots) {
          // Busca detalhes adicionais se houver URL de detalhe
          if (lot.edital_url) {
            try {
              const detailData = await this.scrapeDetailPage(lot.edital_url);
              Object.assign(lot, detailData);
            } catch (error) {
              this.addError('detail', `Erro ao buscar detalhes do lote ${lot.source_lot_ref}: ${error}`, lot.edital_url, lot.source_lot_ref);
            }
            await this.delay(500); // Delay menor entre detalhes
          }

          const saved = await this.saveLot(lot);
          if (saved) savedCount++;
          lots.push(lot);
        }

        // Delay entre páginas
        if (page < totalPages) {
          await this.delay();
        }
      } catch (error) {
        this.addError('list', `Erro na página ${page}: ${error}`, this.getListPageUrl(page));
        // Continua para a próxima página mesmo com erro
      }
    }

    const durationMs = Date.now() - this.startTime;

    console.log(`[${this.getSourceName()}] Concluído: ${savedCount}/${lots.length} lotes salvos em ${(durationMs / 1000).toFixed(1)}s`);

    return {
      success: this.errors.length === 0,
      lots,
      errors: this.errors,
      stats: {
        totalFound: lots.length,
        totalSaved: savedCount,
        totalErrors: this.errors.length,
        durationMs,
      },
    };
  }

  getErrors(): ScraperError[] {
    return this.errors;
  }

  getState(): ScraperState {
    return {
      lastRun: new Date(),
      lastSuccessRun: this.errors.length === 0 ? new Date() : undefined,
      totalRuns: 1, // Seria persistido em produção
      totalLotsSaved: 0, // Seria persistido em produção
      lastError: this.errors.length > 0 ? this.errors[this.errors.length - 1].message : undefined,
    };
  }
}