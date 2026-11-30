// @ts-nocheck
// Script CLI para executar o scraper REAL da Caixa (Playwright com extração completa)
// Uso: npx tsx scripts/scrape-caixa-real.ts [maxPages] [headless:true|false] [estado=SP] [cidade=...] [modalidade=...]

import "dotenv/config";
import { runCaixaRealScraper } from '@/lib/scrapers/caixa-real-scraper';
import { db } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { Prisma } from '@prisma/client';

async function main() {
  // Valida variáveis de ambiente
  getEnv();

  const args = process.argv.slice(2);
  const maxPages = args.find(a => !isNaN(Number(a))) ? parseInt(args.find(a => !isNaN(Number(a))!)!, 10) : 5;
  const headless = args.includes('headless:true') || args.includes('--headless');
  const estado = args.find(a => a.startsWith('estado='))?.split('=')[1]?.toUpperCase();
  const cidade = args.find(a => a.startsWith('cidade='))?.split('=')[1];
  const modalidade = args.find(a => a.startsWith('modalidade='))?.split('=')[1];

  console.log('🚀 Iniciando scraper REAL da Caixa (dados + imagens)...');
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

    const result = await runCaixaRealScraper({
      maxPages,
      headless,
      delayMs: 3000,
      filters,
    });

    const duration = (Date.now() - startTime) / 1000;

    console.log('');
    console.log('📊 Resultado do Scraping REAL:');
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

    // Lotes com imagem (stored in attributes JSON)
    const lotsWithImages2 = await db.$queryRaw<{count: bigint}[]>`
      SELECT COUNT(*) as count FROM "Lot"
      WHERE "source" = 'caixa'
      AND "attributes" IS NOT NULL
      AND "attributes"->>'allImages' IS NOT NULL
      AND jsonb_array_length(("attributes"->>'allImages')::jsonb) > 0
    `;
    const totalLots = await db.lot.count({ where: { source: 'caixa' } });
    console.log('');
    console.log(`🖼️  Lotes com imagem: ${Number(lotsWithImages2[0]?.count || 0)}/${totalLots}`);

    // Show sample of saved lots with images
    const sampleLots = await db.lot.findMany({
      where: {
        source: 'caixa',
        attributes: { path: ['allImages'], array_contains: '' }, // will filter in JS
      },
      take: 10,
      take: 5,
      select: {
        externalId: true,
        title: true,
        state: true,
        city: true,
        minimumBid: true,
        imageUrls: true,
      },
    });

    if (sampleLots.length > 0) {
      console.log('');
      console.log('📸 Amostra de lotes com imagens:');
      sampleLots.forEach(lot => {
        const attrs = lot.attributes as any;
        const allImages = attrs?.allImages || [];
        const imgCount = Array.isArray(allImages) ? allImages.length : 0;
        const mainImage = lot.image_url;
        console.log(`   ${lot.source_lot_ref} - ${lot.title} (${lot.city}/${lot.state}) - R$ ${Number(lot.minimum_bid || 0).toLocaleString('pt-BR')} - ${imgCount} imagens`);
        if (mainImage) console.log(`      🖼️  Principal: ${mainImage}`);
        if (imgCount > 0) {
          allImages.slice(0, 2).forEach((img: string) => console.log(`      🖼️  ${img}`));
        }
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
