import "dotenv/config";
import { runCaixaScraper } from "./src/lib/scrapers/caixa";

async function main() {
  console.log("Iniciando scraper real da Caixa...");
  const result = await runCaixaScraper(3);
  
  console.log("\n=== RESULTADO ===");
  console.log("Sucesso:", result.success);
  console.log("Total encontrados:", result.stats.totalFound);
  console.log("Total salvos:", result.stats.totalSaved);
  console.log("Erros:", result.stats.totalErrors);
  console.log("Duração:", (result.stats.durationMs / 1000).toFixed(1), "s");
  
  if (result.lots.length > 0) {
    console.log("\n=== PRIMEIROS 3 LOTES ===");
    result.lots.slice(0, 3).forEach((lot: any, i) => {
      console.log(`${i+1}. ${lot.title}`);
      console.log(`   Ref: ${lot.source_lot_ref}`);
      console.log(`   Avaliação: R$ ${Number(lot.appraisal_value).toLocaleString('pt-BR')}`);
      console.log(`   Lance mínimo: R$ ${Number(lot.minimum_bid).toLocaleString('pt-BR')}`);
      console.log(`   Desconto: ${lot.discount_pct ?? 'N/A'}%`);
      console.log(`   Local: ${lot.city}/${lot.state} - ${lot.neighborhood || 'N/A'}`);
      console.log(`   Imagem: ${lot.image_url || 'SEM IMAGEM'}`);
      console.log(`   Edital: ${lot.edital_url || 'N/A'}`);
      console.log("");
    });
  }
  
  if (result.errors.length > 0) {
    console.log("\n=== ERROS ===");
    result.errors.forEach(e => console.log(`[${e.step}] ${e.message} ${e.url ? `(${e.url})` : ''}`));
  }
}

main().catch(console.error);
