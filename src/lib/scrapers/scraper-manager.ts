import "dotenv/config";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export interface ScraperConfig {
  source: string;
  maxPages: number;
  delayMs: number;
  estado?: string;
  onlyActive?: boolean;
  minPrice?: number;
  maxPrice?: number;
  city?: string;
}

export interface ScraperResult {
  success: boolean;
  source: string;
  stats: {
    totalFound: number;
    totalSaved: number;
    totalUpdated: number;
    totalErrors: number;
  };
  errors: Array<{
    step: string;
    message: string;
    lotRef?: string;
  }>;
  duration: number;
}

export interface Scraper {
  name: string;
  run: (config: ScraperConfig) => Promise<ScraperResult>;
}

export class ScraperManager {
  private scrapers: Map<string, Scraper> = new Map();
  private results: ScraperResult[] = [];

  register(scraper: Scraper) {
    this.scrapers.set(scraper.name, scraper);
  }

  async runAll(configs: Map<string, ScraperConfig>): Promise<ScraperResult[]> {
    this.results = [];

    for (const [name, config] of configs) {
      const scraper = this.scrapers.get(name);
      if (!scraper) {
        console.log(`⚠️  Scraper "${name}" não encontrado`);
        continue;
      }

      console.log(`\n🚀 Executando scraper: ${name}`);
      const startTime = Date.now();

      try {
        const result = await scraper.run(config);
        result.duration = (Date.now() - startTime) / 1000;
        this.results.push(result);

        console.log(`✅ ${name} concluído em ${result.duration.toFixed(1)}s`);
        console.log(`   Encontrados: ${result.stats.totalFound}`);
        console.log(`   Salvos: ${result.stats.totalSaved}`);
        console.log(`   Atualizados: ${result.stats.totalUpdated}`);
        console.log(`   Erros: ${result.stats.totalErrors}`);
      } catch (error) {
        console.error(`💥 Erro no scraper ${name}:`, error);
        this.results.push({
          success: false,
          source: name,
          stats: { totalFound: 0, totalSaved: 0, totalUpdated: 0, totalErrors: 1 },
          errors: [{ step: 'fatal', message: String(error) }],
          duration: (Date.now() - startTime) / 1000,
        });
      }
    }

    return this.results;
  }

  async runOne(name: string, config: ScraperConfig): Promise<ScraperResult | null> {
    const scraper = this.scrapers.get(name);
    if (!scraper) {
      console.log(`⚠️  Scraper "${name}" não encontrado`);
      return null;
    }

    console.log(`\n🚀 Executando scraper: ${name}`);
    const startTime = Date.now();

    try {
      const result = await scraper.run(config);
      result.duration = (Date.now() - startTime) / 1000;
      this.results.push(result);
      return result;
    } catch (error) {
      console.error(`💥 Erro no scraper ${name}:`, error);
      return {
        success: false,
        source: name,
        stats: { totalFound: 0, totalSaved: 0, totalUpdated: 0, totalErrors: 1 },
        errors: [{ step: 'fatal', message: String(error) }],
        duration: (Date.now() - startTime) / 1000,
      };
    }
  }

  getResults(): ScraperResult[] {
    return this.results;
  }

  printSummary() {
    console.log('\n📊 RESUMO GERAL');
    console.log('='.repeat(60));

    let totalFound = 0;
    let totalSaved = 0;
    let totalUpdated = 0;
    let totalErrors = 0;

    for (const result of this.results) {
      console.log(`${result.source}:`);
      console.log(`  Encontrados: ${result.stats.totalFound}`);
      console.log(`  Salvos: ${result.stats.totalSaved}`);
      console.log(`  Atualizados: ${result.stats.totalUpdated}`);
      console.log(`  Erros: ${result.stats.totalErrors}`);
      console.log(`  Tempo: ${result.duration.toFixed(1)}s`);

      totalFound += result.stats.totalFound;
      totalSaved += result.stats.totalSaved;
      totalUpdated += result.stats.totalUpdated;
      totalErrors += result.stats.totalErrors;
    }

    console.log('-'.repeat(60));
    console.log(`TOTAL: ${totalFound} encontrados, ${totalSaved} salvos, ${totalUpdated} atualizados, ${totalErrors} erros`);
  }
}

export async function validateLotData(lotData: any): Promise<{ valid: boolean; errors: string[] }> {
  const errors: string[] = [];

  if (!lotData.source || !lotData.source_lot_ref) {
    errors.push('Fonte e referência são obrigatórios');
  }

  if (!lotData.title || lotData.title.length < 5) {
    errors.push('Título muito curto ou ausente');
  }

  if (!lotData.state || lotData.state.length !== 2) {
    errors.push('Estado inválido (deve ser UF com 2 letras)');
  }

  if (!lotData.city) {
    errors.push('Cidade é obrigatória');
  }

  if (lotData.minimum_bid !== null && lotData.minimum_bid !== undefined) {
    const bid = Number(lotData.minimum_bid);
    if (isNaN(bid) || bid < 0) {
      errors.push('Lance mínimo inválido');
    }
  }

  if (lotData.auction_date) {
    const date = new Date(lotData.auction_date);
    if (isNaN(date.getTime())) {
      errors.push('Data do leilão inválida');
    }
  }

  return { valid: errors.length === 0, errors };
}

export async function getDataQualityStats(source: string) {
  const stats = await db.lot.groupBy({
    by: ['state'],
    where: { source },
    _count: true,
    _avg: { minimum_bid: true },
    _min: { minimum_bid: true },
    _max: { minimum_bid: true },
  });

  const withImages = await db.lot.count({
    where: { source, image_url: { not: null } },
  });

  const total = await db.lot.count({ where: { source } });

  const recent = await db.lot.count({
    where: {
      source,
      created_at: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });

  return {
    total,
    withImages,
    imageCoverage: total > 0 ? (withImages / total * 100).toFixed(1) : 0,
    recent24h: recent,
    byState: stats.map(s => ({
      state: s.state,
      count: s._count,
      avgPrice: s._avg.minimum_bid ? Number(s._avg.minimum_bid) : 0,
      minPrice: s._min.minimum_bid ? Number(s._min.minimum_bid) : 0,
      maxPrice: s._max.minimum_bid ? Number(s._max.minimum_bid) : 0,
    })),
  };
}

export async function cleanupOldLots(source: string, daysOld: number = 90): Promise<number> {
  const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

  const result = await db.lot.deleteMany({
    where: {
      source,
      updated_at: { lt: cutoffDate },
      auction_date: { lt: new Date() }, // Apenas leilões passados
    },
  });

  return result.count;
}