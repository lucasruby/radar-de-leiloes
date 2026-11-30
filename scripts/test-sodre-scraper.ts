// @ts-nocheck
import "dotenv/config";
import { runSodreSantoroScraper } from "@/lib/scrapers/sodre-santoro";

async function main() {
  console.log('🧪 Testando scraper Sodré Santoro (rápido - 1 página)...');

  const result = await runSodreSantoroScraper({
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
