// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 200 });
  const page = await browser.newPage();
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('vipleiloes') && (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('imovel') || url.includes('busca') || url.includes('leilao'))) {
      console.log(`[${request.method()}] ${url}`);
      if (request.postData()) console.log(`  Body:`, request.postData().substring(0, 500));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('vipleiloes') && (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('imovel') || url.includes('busca') || url.includes('leilao'))) {
      console.log(`[RESPONSE ${response.status()}] ${url}`);
      const ct = response.headers()['content-type'];
      if (ct?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON keys:`, Object.keys(json));
          if (json.data || json.lotes || json.items || json.results) {
            const arr = json.data || json.lotes || json.items || json.results;
            console.log(`  Array length: ${arr.length}`);
            if (arr.length > 0) console.log(`  First:`, JSON.stringify(arr[0], null, 2).substring(0, 2000));
          }
        } catch {}
      }
    }
  });
  
  try {
    // Tentar a homepage primeiro
    console.log("=== ACESSANDO VIP LEILÕES HOME ===");
    await page.goto('https://www.vipleiloes.com.br', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    console.log("URL:", page.url());
    console.log("Título:", await page.title());
    
    // Procurar links para imóveis
    const links = await page.locator('a[href*="imovel"], a[href*="leilao"], a[href*="busca"]').all();
    console.log(`\nLinks encontrados: ${links.length}`);
    for (let i = 0; i < Math.min(links.length, 10); i++) {
      const href = await links[i].getAttribute('href');
      const text = await links[i].textContent();
      console.log(`  ${text?.trim()}: ${href}`);
    }
    
    // Tentar ir para a página de leilões
    const leiloesLink = page.locator('a[href*="/leiloes"]').first();
    if (await leiloesLink.count() > 0) {
      const href = await leiloesLink.getAttribute('href');
      console.log(`\n=== ACESSANDO: ${href} ===`);
      await page.goto(href, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(5000);
    }
    
    await page.waitForTimeout(10000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
