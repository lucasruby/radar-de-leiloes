import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  // Bloquear recursos desnecessários
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.includes('google') || url.includes('analytics') || url.includes('gtm') || 
        url.includes('clarity') || url.includes('goadopt') || url.includes('pure.cloud') ||
        url.includes('sae1.pure.cloud') || url.includes('axeptio') || url.includes('disclaimer')) {
      return route.abort();
    }
    route.continue();
  });
  
  page.on('request', request => {
    const url = request.url();
    if (url.includes('detalhe') || url.includes('imovel') || url.includes('api') || url.includes('json')) {
      console.log(`[REQUEST] ${request.method()} ${url}`);
      const postData = request.postData();
      if (postData) console.log(`  PostData:`, postData.substring(0, 3000));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('detalhe') || url.includes('imovel')) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const contentType = response.headers()['content-type'];
      console.log(`  Content-Type: ${contentType}`);
    }
  });
  
  try {
    // Ir DIRETO para a página de busca
    console.log("Acessando página de busca...");
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis', { 
      waitUntil: 'domcontentloaded',
      timeout: 60000 
    });
    await page.waitForTimeout(3000);
    
    // Preencher estado SP
    await page.selectOption('select[name="cmb_estado"]', 'SP');
    await page.waitForTimeout(2000);
    
    // Submeter formulário
    await page.evaluate(() => {
      const form = document.querySelector('form');
      if (form) form.submit();
    });
    
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(5000);
    
    console.log("URL:", page.url());
    console.log("Título:", await page.title());
    
    // Chamar detalhe_imovel para o primeiro imóvel
    console.log("\n=== Chamando detalhe_imovel(8787719582877) ===");
    await page.evaluate(() => {
      // @ts-ignore
      window.detalhe_imovel(8787719582877);
    });
    
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(5000);
    
    console.log("\nURL após detalhe:", page.url());
    console.log("Título:", await page.title());
    
    const html = await page.content();
    console.log("HTML length:", html.length);
    
    // Salvar HTML
    const fs = require('fs');
    fs.writeFileSync('caixa-detail.html', html);
    console.log("HTML salvo em caixa-detail.html");
    
    await page.screenshot({ path: 'caixa-detail.png', fullPage: true });
    console.log("Screenshot salvo");
    
    console.log("\n⏳ Aguardando 30s...");
    await page.waitForTimeout(30000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
