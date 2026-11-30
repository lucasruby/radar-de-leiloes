import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: false, slowMo: 1000 });
  const page = await browser.newPage();
  
  try {
    // Nova URL de busca
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis', { 
      waitUntil: 'networkidle',
      timeout: 120000 
    });
    
    console.log("Título:", await page.title());
    console.log("URL:", page.url());
    
    await page.screenshot({ path: "/tmp/caixa-busca.png", fullPage: true });
    console.log("Screenshot salvo");
    
    // Verificar se há formulário de busca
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
    
    // Preencher e submeter busca (sem filtros = todos)
    // Procurar botão de buscar
    const buscarBtn = await page.$('input[type="submit"][value*="Buscar"], button:has-text("Buscar"), input[name*="btnBuscar"]');
    if (buscarBtn) {
      console.log("\nClicando em Buscar...");
      await buscarBtn.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(5000);
      
      console.log("URL após busca:", page.url());
      console.log("Título:", await page.title());
      
      await page.screenshot({ path: "/tmp/caixa-resultados.png", fullPage: true });
      
      // Extrair resultados
      const html = await page.content();
      console.log("\n=== HTML RESULTADOS (primeiros 20000) ===");
      console.log(html.substring(0, 20000));
    }
    
    console.log("\n⏳ Aguardando 60s...");
    await page.waitForTimeout(60000);
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
