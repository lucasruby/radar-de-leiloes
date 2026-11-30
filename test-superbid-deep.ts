// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 200 });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  const apiCalls: any[] = [];
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('superbid.net') && (url.includes('offer') || url.includes('lot') || url.includes('item') || url.includes('search') || url.includes('query') || url.includes('api') || url.includes('v2') || url.includes('v1'))) {
      apiCalls.push({
        method: request.method(),
        url: url,
        postData: request.postData(),
        headers: request.headers()
      });
      console.log(`[${request.method()}] ${url}`);
      if (request.postData()) console.log(`  Body:`, request.postData().substring(0, 500));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('superbid.net') && (url.includes('offer') || url.includes('lot') || url.includes('item') || url.includes('search') || url.includes('query') || url.includes('api') || url.includes('v2') || url.includes('v1'))) {
      console.log(`[RESPONSE ${response.status()}] ${url}`);
      const ct = response.headers()['content-type'];
      if (ct?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON keys:`, Object.keys(json));
          if (json.offers || json.data || json.items || json.results || json.lots) {
            const arr = json.offers || json.data || json.items || json.results || json.lots;
            console.log(`  ✅ ARRAY: ${arr.length} items`);
            if (arr.length > 0) {
              console.log(`  First:`, JSON.stringify(arr[0], null, 2).substring(0, 2000));
            }
          }
        } catch {}
      }
    }
  });
  
  try {
    // Acessar um evento específico
    console.log("=== ACESSANDO EVENTO ===");
    await page.goto('https://www.superbid.net/evento/feirao-de-imoveis-782728', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    // Scroll para carregar mais
    console.log("\n=== SCROLL ===");
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => window.scrollBy(0, 1000));
      await page.waitForTimeout(1000);
    }
    
    // Tentar clicar em "Ver mais" ou paginação
    console.log("\n=== PROCURANDO PAGINAÇÃO ===");
    const loadMore = page.locator('button:has-text("Carregar mais"), button:has-text("Ver mais"), a:has-text("Próxima"), button:has-text("Próxima")').first();
    if (await loadMore.count() > 0) {
      console.log("Botão encontrado, clicando...");
      await loadMore.click();
      await page.waitForTimeout(3000);
    }
    
    // Tentar acessar a página 2 via URL
    console.log("\n=== ACESSANDO PÁGINA 2 ===");
    await page.goto('https://www.superbid.net/evento/feirao-de-imoveis-782728?pageNumber=2&pageSize=30&orderBy=lotNumber:asc;subLotNumber:asc', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    console.log("\n=== AGUARDANDO ===");
    await page.waitForTimeout(10000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    console.log("\n=== TODAS AS CHAMADAS API ===");
    apiCalls.forEach((call, i) => {
      console.log(`${i+1}. [${call.method}] ${call.url}`);
    });
    await browser.close();
  }
}

main().catch(console.error);
