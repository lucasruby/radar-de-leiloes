import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Block unnecessary resources
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.includes('google') || url.includes('analytics') || url.includes('gtm') || 
        url.includes('clarity') || url.includes('googletag') || url.includes('hubspot') ||
        url.includes('youtube') || url.includes('facebook') || url.includes('fonts.google')) {
      return route.abort();
    }
    route.continue();
  });
  
  try {
    console.log("Acessando categoria imóveis...");
    await page.goto('https://exchange.superbid.net/categorias/imoveis?pageNumber=1&pageSize=30&orderBy=score:desc&isHomeCategory=true', { 
      waitUntil: 'domcontentloaded', 
      timeout: 120000 
    });
    await page.waitForTimeout(5000);
    
    // Obter HTML
    const html = await page.content();
    console.log('HTML length:', html.length);
    
    // Procurar por __NEXT_DATA__
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([^<]+)<\/script>/);
    if (nextDataMatch) {
      const nextData = JSON.parse(nextDataMatch[1]);
      console.log('=== NEXT_DATA ENCONTRADO ===');
      console.log('Keys:', Object.keys(nextData));
      
      // Buscar ofertas recursivamente
      const findOffers = (obj: any, path: string = '') => {
        if (!obj || typeof obj !== 'object') return;
        if (Array.isArray(obj) && obj.length > 0) {
          const first = obj[0];
          if (first && typeof first === 'object' && (first.id || first.offerId || first.lotId || first.title || first.name || first.desc)) {
            console.log(`\n🎯 ARRAY ENCONTRADO EM: ${path}`);
            console.log(`   Length: ${obj.length}`);
            console.log(`   First item keys:`, Object.keys(first));
            console.log(`   First item:`, JSON.stringify(first, null, 2).substring(0, 2000));
            return true;
          }
        }
        for (const key of Object.keys(obj)) {
          if (findOffers(obj[key], `${path}.${key}`)) return true;
        }
        return false;
      };
      findOffers(nextData);
      
    } else {
      console.log('__NEXT_DATA__ não encontrado');
    }
    
    // Salvar HTML para análise
    const fs = require('fs');
    fs.writeFileSync('superbid-page.html', html);
    console.log('\nHTML salvo em superbid-page.html');
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
