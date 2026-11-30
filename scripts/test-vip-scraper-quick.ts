// @ts-nocheck
import "dotenv/config";
import { runVipLeiloesScraper } from "@/lib/scrapers/vip-leiloes";

async function main() {
  console.log('🧪 Testando scraper VIP Leilões (rápido - 1 página)...');

  const result = await runVipLeiloesScraper({
    maxPages: 1, // Apenas 1 página para teste rápido
    delayMs: 1000,
    estado: '', // Todos os estados
    onlyActive: true,
    categorias: ['imoveis', 'veiculos', 'eletronicos', 'joias', 'relogios', 'moveis', 'esportes'],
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
