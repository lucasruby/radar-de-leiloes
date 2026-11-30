import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 300 });
  const page = await browser.newPage();
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('offer-query') && (url.includes('offer') || url.includes('search') || url.includes('query'))) {
      console.log(`[REQUEST] ${request.method()} ${url}`);
      const postData = request.postData();
      if (postData) console.log(`  Body:`, postData.substring(0, 500));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('offer-query') && (url.includes('offer') || url.includes('search') || url.includes('query'))) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const ct = response.headers()['content-type'];
      if (ct?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON keys:`, Object.keys(json));
          if (json.offers || json.data || json.items || json.results) {
            const arr = json.offers || json.data || json.items || json.results;
            console.log(`  Array length:`, arr.length);
            if (arr.length > 0) {
              console.log(`  First item:`, JSON.stringify(arr[0], null, 2).substring(0, 2000));
            }
          }
        } catch {}
      }
    }
  });
  
  try {
    // Ir para a página de categoria e esperar carregar
    console.log("Acessando categoria imóveis...");
    await page.goto('https://exchange.superbid.net/categorias/imoveis?pageNumber=1&pageSize=30&orderBy=score:desc&isHomeCategory=true', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(10000);
    
    // Scroll para trigger lazy loading
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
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
