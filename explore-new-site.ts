import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  try {
    // Nova URL principal
    await page.goto('https://www.caixa.gov.br/voce/habitacao/imoveis-venda/Paginas/default.aspx', { 
      waitUntil: 'networkidle',
      timeout: 120000 
    });
    
    console.log("Título:", await page.title());
    console.log("URL:", page.url());
    
    // Tirar screenshot
    await page.screenshot({ path: "/tmp/caixa-home.png", fullPage: true });
    console.log("Screenshot salvo");
    
    // Procurar links para busca de imóveis
    const links = await page.$$eval('a', els => els.map(e => ({ href: e.href, text: e.innerText.trim() })).filter(l => l.text && l.href));
    console.log("\n=== LINKS ENCONTRADOS ===");
    links.filter(l => l.text.toLowerCase().includes('imóv') || l.text.toLowerCase().includes('busca') || l.text.toLowerCase().includes('leil') || l.href.includes('imoveis')).forEach(l => console.log(`  ${l.text}: ${l.href}`));
    
    // Aguardar
    console.log("\n⏳ Aguardando 60s para exploração manual...");
    await page.waitForTimeout(60000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
