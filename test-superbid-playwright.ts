import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const page = await browser.newPage();
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('lote') || url.includes('lot') || url.includes('item') || url.includes('search') || url.includes('query')) {
      console.log(`[REQUEST] ${request.method()} ${url}`);
      const postData = request.postData();
      if (postData) console.log(`  Body:`, postData.substring(0, 500));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('lote') || url.includes('lot') || url.includes('item') || url.includes('search') || url.includes('query') || url.includes('v2/')) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const ct = response.headers()['content-type'];
      if (ct?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON keys:`, Object.keys(json));
          if (json.data || json.lots || json.items) {
            const arr = json.data || json.lots || json.items;
            console.log(`  Array length:`, arr.length);
            if (arr.length > 0) {
              console.log(`  First item:`, JSON.stringify(arr[0], null, 2).substring(0, 1500));
            }
          }
        } catch {}
      }
    }
  });
  
  try {
    // Ir direto para um evento específico
    console.log("Acessando evento específico...");
    await page.goto('https://www.superbid.net/evento/feirao-de-imoveis-782728', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    console.log("URL:", page.url());
    console.log("Título:", await page.title());
    
    console.log("\n⏳ Aguardando 30s...");
    await page.waitForTimeout(30000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
