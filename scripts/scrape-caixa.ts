// @ts-nocheck
// Script CLI para executar o scraper da Caixa
// Uso: npx tsx scripts/scrape-caixa.ts [maxPages]

import { runCaixaScraper } from '@/lib/scrapers/caixa';
import { db } from '@/lib/db';
import { getEnv } from '@/lib/env';

async function main() {
  // Valida variáveis de ambiente
  getEnv();

  const maxPages = process.argv[2] ? parseInt(process.argv[2], 10) : 10;

  console.log('🚀 Iniciando scraper da Caixa...');
  console.log(`📄 Máximo de páginas: ${maxPages}`);
  console.log('');

  const startTime = Date.now();

  try {
    const result = await runCaixaScraper(maxPages);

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

    process.exit(result.success ? 0 : 1);
  } catch (error) {
    console.error('💥 Erro fatal:', error);
    process.exit(1);
  } finally {
    await db.$disconnect();
  }
}

main();
