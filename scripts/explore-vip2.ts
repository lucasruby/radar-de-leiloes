// @ts-nocheck
import { chromium } from "playwright";

async function exploreVip() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const apiRequests: any[] = [];
  page.on('request', req => {
    const url = req.url();
    if (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('leilao') || url.includes('veiculo') || url.includes('imovel') || url.includes('busca') || url.includes('graphql')) {
      apiRequests.push({ url, method: req.method(), postData: req.postData() });
    }
  });

  // Tentar acessar leilaovip.com.br diretamente
  console.log('Acessando https://www.leilaovip.com.br...');
  try {
    await page.goto('https://www.leilaovip.com.br', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    console.log('URL final:', page.url());
    console.log('Título:', await page.title());
  } catch (e) {
    console.log('Erro ao acessar:', e.message);
  }

  console.log('\n=== Requisições API ===');
  apiRequests.forEach(r => console.log(r.method, r.url, r.postData ? r.postData.substring(0,300) : ''));

  // Procurar links de leilão
  const links = await page.$$eval('a[href]', as => as.map(a => a.href).filter(h => h.includes('leilao') || h.includes('lote') || h.includes('busca') || h.includes('veiculo') || h.includes('imovel') || h.includes('produto')));
  console.log('\nLinks de leilao/busca:', links.slice(0, 20));

  // Tentar encontrar busca
  const searchInputs = await page.$$eval('input[type="search"], input[name*="busca"], input[name*="search"], input[placeholder*="busca" i], input[placeholder*="search" i]', els => els.map(e => ({ tag: e.tagName, name: e.name, placeholder: e.placeholder, id: e.id })));
  console.log('\nCampos de busca:', searchInputs);

  await browser.close();
}

exploreVip().catch(console.error);
