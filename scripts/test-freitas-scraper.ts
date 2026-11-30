// @ts-nocheck
import "dotenv/config";
import { runFreitasLeiloesScraper } from "@/lib/scrapers/freitas-leiloes";

async function main() {
  console.log('🧪 Testando scraper Freitas Leilões (rápido - 1 página)...');

  const result = await runFreitasLeiloesScraper({
    maxPages: 1,
    delayMs: 1000,
    estado: '',
    onlyActive: true,
    categorias: ['imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis'],
  });

  console.log('\n=== RESULTADO ===');
  console.log('Sucesso:', result.success);
  console.log('Total encontrado:', result.stats.totalFound);
  console.log('Total salvo:', result.stats.totalSaved);
  console.log('Total erros:', result.stats.totalErrors);

  if (result.errors.length > 0) {
    console.log('\nErros:');
    result.errors.forEach(e => console.log(`  - ${e.step}: ${e.message}`));
  }
}

main().catch(console.error);
