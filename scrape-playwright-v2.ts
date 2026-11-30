import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  console.log("Iniciando scraper Playwright da Caixa (v2)...");
  
  const browser = await chromium.launch({ 
    headless: false, // Ver visualmente
    slowMo: 1000 
  });
  const page = await browser.newPage();
  
  try {
    // Tentar URL base primeiro
    await page.goto('https://venda-imoveis.caixa.gov.br', { 
      waitUntil: 'domcontentloaded',
      timeout: 120000 
    });
    
    console.log("Página inicial carregada");
    console.log("Título:", await page.title());
    console.log("URL atual:", page.url());
    
    // Aguardar manualmente se necessário
    console.log("\n⏳ Aguardando 30s para você ver o que acontece...");
    await page.waitForTimeout(30000);
    
    // Tentar navegar para busca
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel-resultado.asp?pagina=1', { 
      waitUntil: 'domcontentloaded',
      timeout: 120000 
    });
    
    console.log("Resultado busca - Título:", await page.title());
    console.log("URL:", page.url());
    
    const html = await page.content();
    console.log("\n=== HTML (primeiros 15000 chars) ===");
    console.log(html.substring(0, 15000));
    
    const fs = await import("fs/promises");
    await fs.writeFile("/tmp/caixa-resultado.html", html);
    console.log("\nHTML salvo em /tmp/caixa-resultado.html");
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
