import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  // Interceptar todas as requisições de rede
  page.on('request', request => {
    const url = request.url();
    if (url.includes('_api') || url.includes('search') || url.includes('query') || url.includes('json')) {
      console.log(`[REQUEST] ${request.method()} ${url}`);
      console.log(`  Headers:`, JSON.stringify(request.headers(), null, 2));
      const postData = request.postData();
      if (postData) console.log(`  PostData:`, postData.substring(0, 2000));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('_api') || url.includes('search') || url.includes('query') || url.includes('json')) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const contentType = response.headers()['content-type'];
      console.log(`  Content-Type: ${contentType}`);
      if (contentType?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON:`, JSON.stringify(json).substring(0, 5000));
        } catch (e) {
          const text = await response.text();
          console.log(`  Text:`, text.substring(0, 2000));
        }
      }
    }
  });
  
  try {
    // Acessar página de resultados da busca SharePoint
    await page.goto('https://www.caixa.gov.br/site/Paginas/Pesquisa.aspx?k=imoveis+caixa', { 
      waitUntil: 'networkidle',
      timeout: 120000 
    });
    
    console.log("Título:", await page.title());
    console.log("URL:", page.url());
    
    // Aguardar carregar resultados
    await page.waitForTimeout(10000);
    
    // Procurar resultados na página
    const results = await page.$$eval('.ms-srch-item, [class*="result"], .srch-result', els =>
      els.slice(0, 5).map(e => ({ text: (e.textContent || '').substring(0, 200), html: e.innerHTML.substring(0, 500) }))
    );
    console.log("\n=== RESULTADOS ===");
    console.log(JSON.stringify(results, null, 2));
    
    // Tentar acessar a API de busca SharePoint diretamente
    console.log("\n=== Testando API SharePoint diretamente ===");
    const apiResponse = await page.evaluate(async () => {
      const response = await fetch('https://www.caixa.gov.br/_api/search/query?querytext=\'imoveis\'&selectproperties=\'Title,Path,Description\'&rowlimit=10', {
        headers: {
          'Accept': 'application/json;odata=verbose',
        }
      });
      return await response.text();
    });
    console.log("API Response:", apiResponse.substring(0, 5000));
    
    console.log("\n⏳ Aguardando 30s...");
    await page.waitForTimeout(30000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
