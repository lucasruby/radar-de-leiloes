import "dotenv/config";
import { chromium } from "playwright";
import { db } from "./src/lib/db";

async function main() {
  console.log("Iniciando scraper Playwright da Caixa...");
  
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Configurar user agent real
  await page.setExtraHTTPHeaders({
    'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
  });
  
  try {
    // Acessar página de busca
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp', { 
      waitUntil: 'networkidle',
      timeout: 60000 
    });
    
    console.log("Página carregada, aguardando conteúdo...");
    
    // Aguardar possível challenge
    await page.waitForTimeout(5000);
    
    // Verificar se há bot protection
    const title = await page.title();
    console.log("Título da página:", title);
    
    if (title.includes("Radware") || title.includes("Block") || title.includes("Challenge")) {
      console.log("⚠️ Bot protection detectado - tentando aguardar...");
      await page.waitForTimeout(15000);
    }
    
    // Tentar buscar imóveis
    // Preencher formulário de busca se necessário
    const hasForm = await page.$('form[name="busca"], form#busca, form.busca');
    if (hasForm) {
      console.log("Formulário de busca encontrado");
      // Clicar em buscar sem filtros (todos)
      await page.click('input[type="submit"], button[type="submit"], button:has-text("Buscar")').catch(() => {});
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(3000);
    }
    
    // Extrair dados da tabela/resultados
    const html = await page.content();
    console.log("\n=== HTML (primeiros 10000 chars) ===");
    console.log(html.substring(0, 10000));
    
    // Salvar HTML para análise
    const fs = await import("fs/promises");
    await fs.writeFile("/tmp/caixa-page.html", html);
    console.log("\nHTML salvo em /tmp/caixa-page.html");
    
  } catch (error) {
    console.error("Erro:", error);
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
