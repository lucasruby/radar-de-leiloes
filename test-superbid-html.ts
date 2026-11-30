// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  try {
    console.log("Acessando categoria imóveis...");
    await page.goto('https://exchange.superbid.net/categorias/imoveis?pageNumber=1&pageSize=30&orderBy=score:desc&isHomeCategory=true', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(5000);
    
    // Obter HTML
    const html = await page.content();
    
    // Procurar por dados de lotes no HTML
    // O Superbid Exchange usa Next.js, pode ter dados em __NEXT_DATA__ ou similar
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([^<]+)<\/script>/);
    if (nextDataMatch) {
      const nextData = JSON.parse(nextDataMatch[1]);
      console.log('=== NEXT_DATA ENCONTRADO ===');
      console.log('Keys:', Object.keys(nextData));
      if (nextData.props?.pageProps) {
        console.log('pageProps keys:', Object.keys(nextData.props.pageProps));
        // Procurar por ofertas/lotes
        const findOffers = (obj: any, path: string = '') => {
          if (!obj || typeof obj !== 'object') return;
          if (Array.isArray(obj) && obj.length > 0 && obj[0]?.id && (obj[0]?.title || obj[0]?.name || obj[0]?.desc)) {
            console.log(`\n🎯 ENCONTRADO ARRAY EM: ${path}`);
            console.log(`   Length: ${obj.length}`);
            console.log(`   First item:`, JSON.stringify(obj[0], null, 2).substring(0, 2000));
            return true;
          }
          for (const key of Object.keys(obj)) {
            if (findOffers(obj[key], `${path}.${key}`)) return true;
          }
          return false;
        };
        findOffers(nextData.props.pageProps);
      }
    } else {
      console.log('__NEXT_DATA__ não encontrado');
    }
    
    // Também procurar por lotes no HTML renderizado
    const lotElements = await page.$$eval('[class*="lot"], [class*="item"], [class*="card"], [data-testid*="lot"]', els => 
      els.slice(0, 5).map(e => ({ 
        class: e.className, 
        text: e.innerText.substring(0, 200),
        html: e.outerHTML.substring(0, 500)
      }))
    );
    console.log('\n=== ELEMENTOS DE LOTES NO HTML ===');
    lotElements.forEach((el, i) => {
      console.log(`${i+1}. Class: ${el.class}`);
      console.log(`   Text: ${el.text}`);
    });
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
