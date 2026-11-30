// @ts-nocheck
import "dotenv/config";
import { runVipLeiloesScraper } from "@/lib/scrapers/vip-leiloes";

async function main() {
  console.log('🧪 Testando scraper VIP Leilões...');

  const result = await runVipLeiloesScraper({
    maxPages: 2, // Apenas 2 páginas para teste
    delayMs: 2000,
    estado: '', // Todos os estados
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
