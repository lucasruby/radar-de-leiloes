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
    if (url.includes('busca-imovel') || url.includes('resultado')) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const contentType = response.headers()['content-type'];
      console.log(`  Content-Type: ${contentType}`);
    }
  });
  
  try {
    // 1. Acessar site principal primeiro
    console.log("1. Acessando site principal...");
    await page.goto('https://venda-imoveis.caixa.gov.br', { 
      waitUntil: 'networkidle',
      timeout: 120000 
    });
    await page.waitForTimeout(3000);
    console.log("Título:", await page.title());
    
    // 2. Acessar página de busca
    console.log("\n2. Acessando página de busca...");
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis', { 
      waitUntil: 'networkidle',
      timeout: 120000 
    });
    await page.waitForTimeout(3000);
    console.log("Título:", await page.title());
    
    // 3. Preencher estado SP
    console.log("\n3. Selecionando estado SP...");
    await page.selectOption('select[name="cmb_estado"]', 'SP');
    await page.waitForTimeout(2000);
    
    // 4. Submeter formulário via POST
    console.log("\n4. Submetendo formulário...");
    await page.evaluate(() => {
      const form = document.querySelector('form');
      if (form) form.submit();
    });
    
    // Aguardar resposta
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(5000);
    
    console.log("\nURL final:", page.url());
    console.log("Título final:", await page.title());
    
    // 5. Extrair resultados
    console.log("\n5. Extraindo resultados...");
    const html = await page.content();
    console.log("HTML length:", html.length);
    
    // Salvar HTML completo
    const fs = require('fs');
    fs.writeFileSync('caixa-result.html', html);
    console.log("HTML salvo em caixa-result.html");
    
    // Procurar por padrões de resultados
    const resultPatterns = [
      /<table[^>]*>[\s\S]*?<\/table>/gi,
      /<div[^>]*class="[^"]*result[^"]*"[^>]*>[\s\S]*?<\/div>/gi,
      /<tr[^>]*>[\s\S]*?<\/tr>/gi,
    ];
    
    for (const pattern of resultPatterns) {
      const matches = html.match(pattern);
      if (matches && matches.length > 0) {
        console.log(`\nPadrão "${pattern}" encontrou ${matches.length} matches`);
        matches.slice(0, 3).forEach((m, i) => {
          if (m.includes('imovel') || m.includes('Imóvel') || m.includes('lote') || m.includes('Lote') || m.includes('R$') || m.includes('matrícula')) {
            console.log(`  Match ${i}:`, m.substring(0, 500));
          }
        });
      }
    }
    
    // Tentar encontrar links de detalhe
    const detailLinks = html.match(/<a[^>]+href=["']([^"']*(?:detalhe|imovel|visualizar)[^"']*)["']/gi);
    if (detailLinks) {
      console.log("\n=== LINKS DE DETALHE ===");
      detailLinks.slice(0, 10).forEach(l => console.log(l));
    }
    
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
