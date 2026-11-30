import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const page = await browser.newPage();
  
  // Interceptar todas as requisições de rede
  page.on('request', request => {
    const url = request.url();
    if (url.includes('api') || url.includes('busca') || url.includes('imovel') || url.includes('search') || url.includes('json') || url.includes('ajax')) {
      console.log(`[REQUEST] ${request.method()} ${url}`);
      console.log(`  Headers:`, JSON.stringify(request.headers(), null, 2));
    }
  });
  
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('api') || url.includes('busca') || url.includes('imovel') || url.includes('search') || url.includes('json') || url.includes('ajax')) {
      console.log(`[RESPONSE] ${response.status()} ${url}`);
      const contentType = response.headers()['content-type'];
      console.log(`  Content-Type: ${contentType}`);
      if (contentType?.includes('json')) {
        try {
          const json = await response.json();
          console.log(`  JSON:`, JSON.stringify(json).substring(0, 2000));
        } catch (e) {
          const text = await response.text();
          console.log(`  Text:`, text.substring(0, 2000));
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
    
    // Aguardar possível carregamento
    await page.waitForTimeout(10000);
    
    // Tentar submeter o formulário se estiver acessível
    const forms = await page.$$eval('form', forms => forms.map(f => ({ 
      action: f.action, 
      method: f.method,
      inputs: Array.from(f.querySelectorAll('input, select')).map(i => ({ 
        name: i.getAttribute('name'), 
        type: i.getAttribute('type'),
        value: i.getAttribute('value'),
        tag: i.tagName
      }))
    })));
    console.log("\n=== FORMULÁRIOS ===");
    console.log(JSON.stringify(forms, null, 2));
    
    // Se chegou aqui, tentar preencher e submeter
    if (forms.length > 0) {
      // Preencher estado SP
      try {
        await page.selectOption('select[name="cmb_estado"]', 'SP');
        await page.waitForTimeout(2000);
        console.log("Estado selecionado");
      } catch (e) {
        console.log("Erro ao selecionar estado:", e);
      }
      
      // Clicar buscar
      const buscarBtn = await page.$('input[type="submit"][value*="Buscar"], button:has-text("Buscar")');
      if (buscarBtn) {
        console.log("Clicando buscar...");
        await buscarBtn.click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(5000);
        console.log("URL após busca:", page.url());
        console.log("Título:", await page.title());
      }
    }
    
    console.log("\n⏳ Aguardando 30s...");
    await page.waitForTimeout(30000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
