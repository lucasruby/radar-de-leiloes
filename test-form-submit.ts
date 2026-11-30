// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  // Interceptar todas as requisições
  page.on('request', request => {
    const url = request.url();
    if (url.includes('busca-imovel') || url.includes('resultado') || url.includes('api') || url.includes('json')) {
      console.log(`[REQUEST] ${request.method()} ${url}`);
      const postData = request.postData();
      if (postData) console.log(`  PostData:`, postData.substring(0, 3000));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('busca-imovel') || url.includes('resultado') || url.includes('api') || url.includes('json')) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const contentType = response.headers()['content-type'];
      console.log(`  Content-Type: ${contentType}`);
      if (contentType?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON:`, JSON.stringify(json).substring(0, 3000));
        } catch (e) {
          const text = await response.text();
          console.log(`  Text:`, text.substring(0, 3000));
        }
      } else if (contentType?.includes('html')) {
        const text = await response.text();
        if (text.includes('imovel') || text.includes('Imóvel') || text.includes('lote') || text.includes('Lote')) {
          console.log(`  HTML contains imovel/lote:`, text.substring(0, 3000));
        }
      }
    }
  });
  
  try {
    // Acessar página de busca
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis', { 
      waitUntil: 'networkidle',
      timeout: 120000 
    });
    
    console.log("Título:", await page.title());
    console.log("URL:", page.url());
    await page.waitForTimeout(3000);
    
    // Preencher estado SP
    await page.selectOption('select[name="cmb_estado"]', 'SP');
    await page.waitForTimeout(2000);
    console.log("Estado SP selecionado");
    
    // Aguardar cidades carregar
    const cidadeOptions = await page.$$eval('select[name="cmb_cidade"] option', opts => opts.map(o => ({ value: o.value, text: o.text })));
    console.log("Cidades disponíveis:", cidadeOptions.slice(0, 10));
    
    // Submeter formulário
    console.log("\n=== SUBMETENDO FORMULÁRIO ===");
    await page.evaluate(() => {
      const form = document.querySelector('form');
      if (form) form.submit();
    });
    
    // Aguardar resposta
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(10000);
    
    console.log("\nURL final:", page.url());
    console.log("Título final:", await page.title());
    
    // Verificar se há resultados
    const html = await page.content();
    console.log("\nHTML length:", html.length);
    console.log("HTML preview:", html.substring(0, 5000));
    
    // Salvar HTML
    const fs = require('fs');
    fs.writeFileSync('/tmp/caixa-result.html', html);
    console.log("HTML salvo em /tmp/caixa-result.html");
    
    await page.screenshot({ path: '/tmp/caixa-result.png', fullPage: true });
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
