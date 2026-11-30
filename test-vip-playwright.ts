// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 200 });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  const apiCalls: string[] = [];
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('vipleiloes') && !url.includes('analytics') && !url.includes('google') && !url.includes('doubleclick') && !url.includes('fontawesome') && !url.includes('bootstrap')) {
      apiCalls.push(`${request.method()} ${url}`);
      if (request.postData()) console.log(`[${request.method()}] ${url}\n  Body: ${request.postData().substring(0, 300)}`);
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('vipleiloes') && !url.includes('analytics') && !url.includes('google') && !url.includes('doubleclick') && !url.includes('fontawesome') && !url.includes('bootstrap')) {
      const ct = response.headers()['content-type'];
      if (ct?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`[RESPONSE ${response.status()}] ${url}`);
          console.log(`  JSON keys:`, Object.keys(json));
          if (json.data || json.lotes || json.items || json.results || json.leiloes || json.imoveis || Array.isArray(json)) {
            const arr = json.data || json.lotes || json.items || json.results || json.leiloes || json.imoveis || json;
            console.log(`  ✅ ARRAY: ${arr.length} items`);
            if (arr.length > 0) console.log(`  First:`, JSON.stringify(arr[0], null, 2).substring(0, 2000));
          }
        } catch {}
      }
    }
  });
  
  try {
    // Acessar página de leilões de imóveis
    console.log("=== ACESSANDO LEILÕES DE IMÓVEIS ===");
    await page.goto('https://www.vipleiloes.com.br/leiloes/imoveis', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    console.log("URL:", page.url());
    console.log("Título:", await page.title());
    
    // Procurar por elementos de lista
    const items = await page.locator('.card, .item, .lote, [class*="leilao"], [class*="imovel"]').all();
    console.log(`\nItens na página: ${items.length}`);
    
    // Scroll
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.scrollBy(0, 1000));
      await page.waitForTimeout(1000);
    }
    
    await page.waitForTimeout(5000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    console.log("\n=== TODAS AS CHAMADAS ===");
    apiCalls.forEach((call, i) => console.log(`${i+1}. ${call}`));
    await browser.close();
  }
}

main().catch(console.error);
