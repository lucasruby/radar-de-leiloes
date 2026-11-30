// @ts-nocheck
// Script CLI para executar o scraper Playwright da Caixa
// Uso: npx tsx scripts/scrape-caixa-playwright.ts [maxPages] [headless:true|false] [estado=SP]

import "dotenv/config";
import { runCaixaPlaywrightScraper } from '@/lib/scrapers/caixa-playwright';
import { db } from '@/lib/db';
import { getEnv } from '@/lib/env';

async function main() {
  // Valida variáveis de ambiente
  getEnv();

  const args = process.argv.slice(2);
  const maxPages = args.find(a => !isNaN(Number(a))) ? parseInt(args.find(a => !isNaN(Number(a))!)!, 10) : 10;
  const headless = args.includes('headless:true') || args.includes('--headless');
  const estado = args.find(a => a.startsWith('estado='))?.split('=')[1]?.toUpperCase();
  const cidade = args.find(a => a.startsWith('cidade='))?.split('=')[1];
  const modalidade = args.find(a => a.startsWith('modalidade='))?.split('=')[1];

  console.log('🚀 Iniciando scraper Playwright da Caixa...');
  console.log(`📄 Máximo de páginas: ${maxPages}`);
  console.log(`🖥️  Headless: ${headless}`);
  if (estado) console.log(`🗺️  Estado: ${estado}`);
  if (cidade) console.log(`🏙️  Cidade: ${cidade}`);
  if (modalidade) console.log(`📋 Modalidade: ${modalidade}`);
  console.log('');

  const startTime = Date.now();

  try {
    const filters: any = {};
    if (estado) filters.estado = estado;
    if (cidade) filters.cidade = cidade;
    if (modalidade) filters.modalidade = modalidade;

    const result = await runCaixaPlaywrightScraper({
      maxPages,
      headless,
      delayMs: 3000,
      filters,
    });

    const duration = (Date.now() - startTime) / 1000;

    console.log('');
    console.log('📊 Resultado do Scraping:');
    console.log(`   ✅ Lotes encontrados: ${result.stats.totalFound}`);
    console.log(`   💾 Lotes salvos: ${result.stats.totalSaved}`);
    console.log(`   ❌ Erros: ${result.stats.totalErrors}`);
    console.log(`   ⏱️  Duração: ${duration.toFixed(1)}s`);

    if (result.errors.length > 0) {
      console.log('');
      console.log('⚠️  Erros encontrados:');
      result.errors.forEach((err, i) => {
        console.log(`   ${i + 1}. [${err.step}] ${err.message}`);
        if (err.url) console.log(`      URL: ${err.url}`);
        if (err.lotRef) console.log(`      Lote: ${err.lotRef}`);
      });
    }

    // Estatísticas por estado
    const lotsByState = await db.lot.groupBy({
      by: ['state'],
      where: { source: 'caixa' },
      _count: true,
      orderBy: { _count: { state: 'desc' } },
    });

    console.log('');
    console.log('📍 Lotes por estado (Caixa):');
    lotsByState.forEach((s: { state: string; _count: number }) => {
      console.log(`   ${s.state}: ${s._count}`);
    });

    // Estatísticas de preço
    const priceStats = await db.lot.aggregate({
      where: { source: 'caixa' },
      _min: { minimum_bid: true },
      _max: { minimum_bid: true },
      _avg: { minimum_bid: true },
    });

    console.log('');
    console.log('💰 Faixa de preços (lance mínimo):');
    console.log(`   Mín: R$ ${Number(priceStats._min.minimum_bid || 0).toLocaleString('pt-BR')}`);
    console.log(`   Máx: R$ ${Number(priceStats._max.minimum_bid || 0).toLocaleString('pt-BR')}`);
    console.log(`   Média: R$ ${Number(priceStats._avg.minimum_bid || 0).toLocaleString('pt-BR')}`);

    // Lotes com imagem
    const lotsWithImages = await db.lot.count({
      where: { source: 'caixa', image_url: { not: null } },
    });
    const totalLots = await db.lot.count({ where: { source: 'caixa' } });
    console.log('');
    console.log(`🖼️  Lotes com imagem: ${lotsWithImages}/${totalLots}`);

    process.exit(result.success ? 0 : 1);
  } catch (error) {
    console.error('💥 Erro fatal:', error);
    process.exit(1);
  } finally {
    await db.$disconnect();
  }
}

main();
