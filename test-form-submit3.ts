// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  // Bloquear recursos desnecessários para acelerar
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
    if (url.includes('busca-imovel') || url.includes('resultado') || url.includes('api') || url.includes('json')) {
      console.log(`[REQUEST] ${request.method()} ${url}`);
      const postData = request.postData();
      if (postData) console.log(`  PostData:`, postData.substring(0, 3000));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('busca-imovel') || url.includes('resultado')) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const contentType = response.headers()['content-type'];
      console.log(`  Content-Type: ${contentType}`);
    }
  });
  
  try {
    // Ir DIRETO para a página de busca
    console.log("Acessando página de busca diretamente...");
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis', { 
      waitUntil: 'domcontentloaded',
      timeout: 60000 
    });
    await page.waitForTimeout(3000);
    console.log("Título:", await page.title());
    console.log("URL:", page.url());
    
    // Preencher estado SP
    console.log("\nSelecionando estado SP...");
    await page.selectOption('select[name="cmb_estado"]', 'SP');
    await page.waitForTimeout(2000);
    
    // Submeter formulário via POST
    console.log("\nSubmetendo formulário...");
    await page.evaluate(() => {
      const form = document.querySelector('form');
      if (form) form.submit();
    });
    
    // Aguardar resposta
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(5000);
    
    console.log("\nURL final:", page.url());
    console.log("Título final:", await page.title());
    
    // Extrair resultados
    console.log("\nExtraindo resultados...");
    const html = await page.content();
    console.log("HTML length:", html.length);
    
    // Salvar HTML completo
    const fs = require('fs');
    fs.writeFileSync('caixa-result.html', html);
    console.log("HTML salvo em caixa-result.html");
    
    // Procurar por tabelas de resultados
    const tables = await page.$$eval('table', tables => 
      tables.map((t, i) => ({ 
        index: i, 
        rows: t.querySelectorAll('tr').length,
        html: t.outerHTML.substring(0, 1000)
      }))
    );
    console.log("\n=== TABELAS ENCONTRADAS ===");
    console.log(JSON.stringify(tables, null, 2));
    
    // Procurar por divs com resultados
    const resultDivs = await page.$$eval('div[class*="result"], div[class*="imovel"], div[class*="card"]', divs => 
      divs.slice(0, 10).map(d => d.outerHTML.substring(0, 500))
    );
    console.log("\n=== DIVS DE RESULTADO ===");
    console.log(JSON.stringify(resultDivs, null, 2));
    
    // Procurar links de detalhe
    const detailLinks = await page.$$eval('a[href*="detalhe"], a[href*="imovel"], a[onclick]', links => 
      links.slice(0, 20).map(l => ({ href: l.href, text: l.innerText.substring(0, 100) }))
    );
    console.log("\n=== LINKS DE DETALHE ===");
    console.log(JSON.stringify(detailLinks, null, 2));
    
    await page.screenshot({ path: 'caixa-result.png', fullPage: true });
    console.log("\nScreenshot salvo");
    
    console.log("\n⏳ Aguardando 30s...");
    await page.waitForTimeout(30000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
