import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  // Interceptar requisições de API
  page.on('request', request => {
    const url = request.url();
    if (url.includes('api') || url.includes('graphql') || url.includes('/v1/') || url.includes('/v2/') || url.includes('search') || url.includes('auction') || url.includes('lot')) {
      console.log(`[API REQUEST] ${request.method()} ${url}`);
      const postData = request.postData();
      if (postData) console.log(`  Body:`, postData.substring(0, 500));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('api') || url.includes('graphql') || url.includes('/v1/') || url.includes('/v2/') || url.includes('search') || url.includes('auction') || url.includes('lot')) {
      console.log(`[API RESPONSE] ${response.status()} ${url}`);
      const ct = response.headers()['content-type'];
      if (ct?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON:`, JSON.stringify(json).substring(0, 500));
        } catch {}
      }
    }
  });
  
  try {
    console.log("Acessando Superbid...");
    await page.goto('https://www.superbid.net', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);
    
    console.log("URL:", page.url());
    console.log("Título:", await page.title());
    
    // Procurar por busca de imóveis
    const links = await page.$$eval('a', els => els.map(e => ({ href: e.href, text: e.innerText.trim() })).filter(l => l.text && l.href));
    console.log("\n=== LINKS COM 'IMÓVEL' OU 'IMOVEL' ===");
    links.filter(l => l.text.toLowerCase().includes('imóv') || l.text.toLowerCase().includes('imovel') || l.href.includes('imovel') || l.href.includes('real_estate')).forEach(l => console.log(`  ${l.text}: ${l.href}`));
    
    console.log("\n⏳ Aguardando 30s para exploração...");
    await page.waitForTimeout(30000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
