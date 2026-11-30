// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 200 });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('superbid.net') && (url.includes('offer') || url.includes('lot') || url.includes('item') || url.includes('api') || url.includes('v2') || url.includes('detail') || url.includes('product'))) {
      console.log(`[${request.method()}] ${url}`);
      if (request.postData()) console.log(`  Body:`, request.postData().substring(0, 500));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('superbid.net') && (url.includes('offer') || url.includes('lot') || url.includes('item') || url.includes('api') || url.includes('v2') || url.includes('detail') || url.includes('product'))) {
      console.log(`[RESPONSE ${response.status()}] ${url}`);
      const ct = response.headers()['content-type'];
      if (ct?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON keys:`, Object.keys(json));
        } catch {}
      }
    }
  });
  
  try {
    // Pegar um evento da lista e tentar acessar a página de detalhe de um lote
    console.log("=== ACESSANDO EVENTO COM LOTES ===");
    await page.goto('https://www.superbid.net/evento/feirao-de-imoveis-782728', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    // Procurar links de lotes
    const lotLinks = await page.locator('a[href*="/lote/"], a[href*="/lot/"], a[href*="/oferta/"], a[href*="/offer/"]').all();
    console.log(`\nLinks de lotes encontrados: ${lotLinks.length}`);
    
    for (let i = 0; i < Math.min(lotLinks.length, 3); i++) {
      const href = await lotLinks[i].getAttribute('href');
      console.log(`  Lote ${i+1}: ${href}`);
    }
    
    if (lotLinks.length > 0) {
      const firstLotHref = await lotLinks[0].getAttribute('href');
      if (firstLotHref) {
        console.log(`\n=== ACESSANDO DETALHE DO LOTE: ${firstLotHref} ===`);
        await page.goto(firstLotHref, { waitUntil: 'networkidle', timeout: 60000 });
        await page.waitForTimeout(5000);
      }
    }
    
    await page.waitForTimeout(10000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
