// @ts-nocheck
import "dotenv/config";
import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
      '--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'pt-BR',
  });

  const page = await context.newPage();

  // Testar a página de avisos de edital
  const url = 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/licitacoes-e-contratos/avisos-de-edital-de-leilao';
  console.log(`Acessando: ${url}`);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r => setTimeout(r, 3000));

  console.log(`URL final: ${page.url()}`);

  // Buscar todos os links
  const allLinks = await page.$$eval('a[href]', links =>
    links.map(l => l.href).filter(h => h && !h.includes('javascript:') && !h.includes('#') && !h.includes('mailto:'))
  );
  console.log(`\nTotal links: ${allLinks.length}`);
  
  // Filtrar links de edital/leilao/pdf
  const editalLinks = allLinks.filter(h => 
    h.includes('edital') || h.includes('leilao') || h.includes('.pdf')
  );
  console.log(`Links edital/leilao/pdf: ${editalLinks.length}`);
  editalLinks.forEach(l => console.log(`  ${l}`));

  // Buscar texto da página
  const pageText = await page.evaluate(() => document.body.innerText || '');
  console.log(`\nTexto da página (primeiros 3000 chars):`);
  console.log(pageText.substring(0, 3000));

  await browser.close();
}
main();

