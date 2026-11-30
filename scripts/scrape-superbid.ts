// @ts-nocheck
// Script CLI para executar o scraper Superbid API
// Uso: npx tsx scripts/scrape-superbid.ts [maxPages] [estado=SP] [categoria=real_estate] [token=...]

import "dotenv/config";
import { runSuperbidScraper } from '@/lib/scrapers/superbid-api';
import { db } from '@/lib/db';

async function main() {
  const args = process.argv.slice(2);
  const maxPages = args.find(a => !isNaN(Number(a))) ? parseInt(args.find(a => !isNaN(Number(a))!)!, 10) : 10;
  const estado = args.find(a => a.startsWith('estado='))?.split('=')[1]?.toUpperCase();
  const categoria = args.find(a => a.startsWith('categoria='))?.split('=')[1];
  const token = args.find(a => a.startsWith('token='))?.split('=')[1] || process.env.SUPERBID_TOKEN;

  console.log('🚀 Iniciando scraper Superbid API...');
  console.log(`📄 Máximo de páginas: ${maxPages}`);
  if (estado) console.log(`🗺️  Estado: ${estado}`);
  if (categoria) console.log(`📂 Categoria: ${categoria}`);
  if (token) console.log(`🔑 Token: ${token.substring(0, 10)}...`);
  console.log('');

  const startTime = Date.now();

  try {
    const result = await runSuperbidScraper({
      maxPages,
      delayMs: 1000,
      estado,
      categoria,
      token,
    });

    const duration = (Date.now() - startTime) / 1000;

    console.log('');
    console.log('📊 Resultado do Scraping Superbid:');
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

    // Estatísticas
    const lotsByState = await db.lot.groupBy({
      by: ['state'],
      where: { source: 'superbid' },
      _count: true,
      orderBy: { _count: { state: 'desc' } },
    });

    console.log('');
    console.log('📍 Lotes por estado (Superbid):');
    lotsByState.forEach((s: { state: string; _count: number }) => {
      console.log(`   ${s.state}: ${s._count}`);
    });

    const priceStats = await db.lot.aggregate({
      where: { source: 'superbid' },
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
      where: {
        source: 'superbid',
        image_url: { not: null },
      },
    });
    const totalLots = await db.lot.count({ where: { source: 'superbid' } });
    console.log('');
    console.log(`🖼️  Lotes com imagem: ${lotsWithImages}/${totalLots}`);

    // Amostra
    const sampleLots = await db.lot.findMany({
      where: { source: 'superbid', image_url: { not: null } },
      take: 5,
      select: {
        source_lot_ref: true,
        title: true,
        state: true,
        city: true,
        minimum_bid: true,
        image_url: true,
      },
    });

    if (sampleLots.length > 0) {
      console.log('');
      console.log('📸 Amostra de lotes com imagens:');
      sampleLots.forEach(lot => {
        console.log(`   ${lot.source_lot_ref} - ${lot.title} (${lot.city}/${lot.state}) - R$ ${Number(lot.minimum_bid || 0).toLocaleString('pt-BR')}`);
        console.log(`      🖼️  ${lot.image_url}`);
      });
    }

    process.exit(result.success ? 0 : 1);
  } catch (error) {
    console.error('💥 Erro fatal:', error);
    process.exit(1);
  } finally {
    await db.$disconnect();
  }
}

main();
