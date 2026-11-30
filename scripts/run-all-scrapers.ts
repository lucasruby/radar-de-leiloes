// @ts-nocheck
// Script CLI para executar todos os scrapers
// Uso: npx tsx scripts/run-all-scrapers.ts [source] [maxPages] [estado]

import "dotenv/config";
import { ScraperManager, ScraperConfig } from '@/lib/scrapers/scraper-manager';
import { runSuperbidScraper } from '@/lib/scrapers/superbid-api';
import { runReceitaFederalScraper } from '@/lib/scrapers/receita-federal-scraper';
import { runVipLeiloesScraper } from '@/lib/scrapers/vip-leiloes';
import { runCaixaCsvScraper } from '@/lib/scrapers/caixa-csv';
import { runSodreSantoroScraper } from '@/lib/scrapers/sodre-santoro';
import { runFreitasLeiloesScraper } from '@/lib/scrapers/freitas-leiloes';
import { runZukScraper } from '@/lib/scrapers/zuk';
import { db } from '@/lib/db';

async function main() {
  const args = process.argv.slice(2);

  const source = args[0] || 'all'; // 'superbid', 'all', ou nome do scraper
  const maxPages = args.find(a => !isNaN(Number(a))) ? parseInt(args.find(a => !isNaN(Number(a))!)!, 10) : 10;
  const estado = args.find(a => a.startsWith('estado='))?.split('=')[1]?.toUpperCase();
  const onlyActive = !args.includes('--all-status');
  const minPrice = args.find(a => a.startsWith('minPrice=')) ? parseFloat(args.find(a => a.startsWith('minPrice='))!.split('=')[1]!) : undefined;
  const maxPrice = args.find(a => a.startsWith('maxPrice=')) ? parseFloat(args.find(a => a.startsWith('maxPrice='))!.split('=')[1]!) : undefined;
  const categorias = args.find(a => a.startsWith('categorias='))?.split('=')[1]?.split(',') || [];

  console.log('🚀 Radar de Leilões - Scraper Manager');
  console.log('='.repeat(50));
  console.log(`Fonte: ${source}`);
  console.log(`Máx páginas: ${maxPages}`);
  if (estado) console.log(`Estado: ${estado}`);
  console.log(`Apenas ativos: ${onlyActive ? 'Sim' : 'Não'}`);
  if (minPrice) console.log(`Preço mínimo: R$ ${minPrice.toLocaleString('pt-BR')}`);
  if (maxPrice) console.log(`Preço máximo: R$ ${maxPrice.toLocaleString('pt-BR')}`);
  console.log('');

  const manager = new ScraperManager();

  // Registrar scrapers
  // Mapear categorias para productTypeIds REAIS do Superbid (offer-query API):
  // 13 = Imóveis
  // 14 = Industrial, Máquinas & Equipamentos
  // 16 = Movimentação & Transporte (caminhões, empilhadeiras, guinchos = vehicles)
  // 17 = Sucatas, Materiais & Resíduos (eletrônicos, móveis, máquinas sucata)
  // NÃO existem productType 15 e 18 na API real
  const CATEGORY_TO_PRODUCT_TYPE: Record<string, number> = {
    'property': 13,      // Imóveis
    'vehicle': 16,       // Movimentação & Transporte (caminhões, empilhadeiras, guinchos)
    'machinery': 14,     // Industrial, Máquinas & Equipamentos
    'electronics': 17,   // Sucatas: Eletrônicos, Informática, Eletrodomésticos
    'jewelry': 17,       // Sucatas: (verificar se tem joias - raro, usar Receita Federal)
    'furniture': 17,     // Sucatas: Móveis
    'imoveis': 13,
    'veiculos': 16,
    'maquinas': 14,
    'eletronicos': 17,
    'joias': 17,
    'relogios': 17,
    'moveis': 17,
  };

  const productTypeIds = categorias.length > 0
    ? categorias.map(c => CATEGORY_TO_PRODUCT_TYPE[c.toLowerCase()]).filter(Boolean)
    : [13]; // Default: apenas imóveis

  console.log(`📦 Product Type IDs: ${productTypeIds.join(', ')}`);

  manager.register({
    name: 'superbid',
    run: async (config: ScraperConfig) => {
      const result = await runSuperbidScraper({
        maxPages: config.maxPages,
        delayMs: config.delayMs,
        estado: config.estado,
        onlyActive: config.onlyActive,
        productTypeIds,
      });

      // Adicionar totalUpdated (o scraper atual já faz upsert)
      return {
        ...result,
        source: 'superbid',
        stats: {
          ...result.stats,
          totalUpdated: result.stats.totalSaved, // Como faz upsert, saved = updated + new
        },
      };
    },
  });

  manager.register({
    name: 'receita_federal',
    run: async (config: ScraperConfig) => {
      const categories = config.categories || ['watches', 'jewelry', 'electronics'];
      const result = await runReceitaFederalScraper({
        maxPages: config.maxPages,
        delayMs: config.delayMs,
        categories,
        estado: config.estado,
        onlyActive: config.onlyActive,
      });

      return {
        ...result,
        source: 'receita_federal',
        stats: {
          ...result.stats,
          totalUpdated: result.stats.totalSaved,
        },
      };
    },
  });

  manager.register({
    name: 'caixa_csv',
    run: async (config: ScraperConfig) => {
      const result = await runCaixaCsvScraper({
        estado: (config.estado?.toLowerCase() as any) || "geral",
        maxStates: config.maxPages || 1, // maxPages used as maxStates for CSV
        delayMs: config.delayMs,
        onlyActive: config.onlyActive,
      });

      return {
        ...result,
        source: 'caixa_csv',
        stats: {
          ...result.stats,
          totalUpdated: result.stats.totalSaved,
        },
      };
    },
  });

  manager.register({
    name: 'vip_leiloes',
    run: async (config: ScraperConfig) => {
      const categorias = config.categories || ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'];
      const result = await runVipLeiloesScraper({
        maxPages: config.maxPages,
        delayMs: config.delayMs,
        estado: config.estado,
        onlyActive: config.onlyActive,
        categorias,
      });

      return {
        ...result,
        source: 'vip_leiloes',
        stats: {
          ...result.stats,
          totalUpdated: result.stats.totalSaved,
        },
      };
    },
  });

  manager.register({
    name: 'sodre_santoro',
    run: async (config: ScraperConfig) => {
      const categorias = config.categories || ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'];
      const result = await runSodreSantoroScraper({
        maxPages: config.maxPages,
        delayMs: config.delayMs,
        estado: config.estado,
        onlyActive: config.onlyActive,
        categorias,
      });

      return {
        ...result,
        source: 'sodre_santoro',
        stats: {
          ...result.stats,
          totalUpdated: result.stats.totalSaved,
        },
      };
    },
  });

  manager.register({
    name: 'freitas_leiloes',
    run: async (config: ScraperConfig) => {
      const categorias = config.categories || ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'];
      const result = await runFreitasLeiloesScraper({
        maxPages: config.maxPages,
        delayMs: config.delayMs,
        estado: config.estado,
        onlyActive: config.onlyActive,
        categorias,
      });

      return {
        ...result,
        source: 'freitas_leiloes',
        stats: {
          ...result.stats,
          totalUpdated: result.stats.totalSaved,
        },
      };
    },
  });

  manager.register({
    name: 'zuk',
    run: async (config: ScraperConfig) => {
      const categorias = config.categories || ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'];
      const result = await runZukScraper({
        maxPages: config.maxPages,
        delayMs: config.delayMs,
        estado: config.estado,
        onlyActive: config.onlyActive,
        categorias,
      });

      return {
        ...result,
        source: 'zuk',
        stats: {
          ...result.stats,
          totalUpdated: result.stats.totalSaved,
        },
      };
    },
  });

  // Configurar scrapers a executar
  const configs = new Map<string, ScraperConfig>();

  const baseConfig: ScraperConfig = {
    maxPages,
    delayMs: 1000,
    estado,
    onlyActive,
    minPrice,
    maxPrice,
  };

  if (source === 'all' || source === 'superbid') {
    configs.set('superbid', baseConfig);
  }

  if (source === 'all' || source === 'receita_federal' || source === 'receita') {
    configs.set('receita_federal', {
      ...baseConfig,
      categories: ['watches', 'jewelry', 'electronics'],
    });
  }

  if (source === 'all' || source === 'caixa_csv' || source === 'caixa') {
    configs.set('caixa_csv', {
      ...baseConfig,
      // maxPages used as maxStates for CSV scraper
    });
  }

  if (source === 'all' || source === 'vip_leiloes' || source === 'vip') {
    configs.set('vip_leiloes', {
      ...baseConfig,
      categories: ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'],
    });
  }

  if (source === 'all' || source === 'sodre_santoro' || source === 'sodre') {
    configs.set('sodre_santoro', {
      ...baseConfig,
      categories: ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'],
    });
  }

  if (source === 'all' || source === 'freitas_leiloes' || source === 'freitas') {
    configs.set('freitas_leiloes', {
      ...baseConfig,
      categories: ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'],
    });
  }

  if (source === 'all' || source === 'zuk') {
    configs.set('zuk', {
      ...baseConfig,
      categories: ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'],
    });
  }

  // Executar
  const startTime = Date.now();
  const results = await manager.runAll(configs);
  const totalDuration = (Date.now() - startTime) / 1000;

  manager.printSummary();
  console.log(`\n⏱️  Tempo total: ${totalDuration.toFixed(1)}s`);

  // Estatísticas de qualidade
  console.log('\n📈 QUALIDADE DOS DADOS');
  console.log('='.repeat(50));

  for (const result of results) {
    if (result.success) {
      const quality = await getDataQualityStats(result.source);
      console.log(`\n${result.source}:`);
      console.log(`  Total no banco: ${quality.total}`);
      console.log(`  Com imagens: ${quality.withImages} (${quality.imageCoverage}%)`);
      console.log(`  Adicionados nas últimas 24h: ${quality.recent24h}`);
      console.log(`  Por estado:`);
      quality.byState.slice(0, 10).forEach(s => {
        console.log(`    ${s.state}: ${s.count} (Média: R$ ${s.avgPrice.toLocaleString('pt-BR')})`);
      });
    }
  }

  await db.$disconnect();
  process.exit(results.every(r => r.success) ? 0 : 1);
}

async function getDataQualityStats(source: string) {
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

main().catch(async (error) => {
  console.error('💥 Erro fatal:', error);
  await db.$disconnect();
  process.exit(1);
});
