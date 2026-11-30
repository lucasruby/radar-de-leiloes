// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 200 });
  const page = await browser.newPage();
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('vipleiloes') && (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('imovel') || url.includes('busca'))) {
      console.log(`[${request.method()}] ${url}`);
      if (request.postData()) console.log(`  Body:`, request.postData().substring(0, 500));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('vipleiloes') && (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('imovel') || url.includes('busca'))) {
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
    console.log("=== ACESSANDO VIP LEILÕES ===");
    await page.goto('https://www.vipleiloes.com.br/imoveis', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    // Procurar filtros e buscar
    console.log("\n=== PROCURANDO FILTROS ===");
    const selects = await page.locator('select').all();
    for (const select of selects) {
      const name = await select.getAttribute('name');
      const id = await select.getAttribute('id');
      console.log(`  Select: name=${name}, id=${id}`);
    }
    
    // Tentar buscar por SP
    const stateSelect = page.locator('select[name*="estado"], select[name*="uf"], select[id*="estado"], select[id*="uf"]').first();
    if (await stateSelect.count() > 0) {
      await stateSelect.selectOption('SP');
      await page.waitForTimeout(2000);
    }
    
    const searchBtn = page.locator('button:has-text("Buscar"), button:has-text("Filtrar"), input[type="submit"]').first();
    if (await searchBtn.count() > 0) {
      await searchBtn.click();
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
