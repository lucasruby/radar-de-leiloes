// @ts-nocheck
import { chromium } from "playwright";

async function exploreVip() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const apiRequests: any[] = [];
  page.on('request', req => {
    const url = req.url();
    if (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('leilao') || url.includes('veiculo') || url.includes('imovel') || url.includes('busca') || url.includes('graphql') || url.includes('agenda') || url.includes('produto')) {
      apiRequests.push({ url, method: req.method(), postData: req.postData() });
    }
  });

  // Acessar a agenda de leilões
  console.log('Acessando https://www.leilaovip.com.br/agenda...');
  await page.goto('https://www.leilaovip.com.br/agenda', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  console.log('URL final:', page.url());
  console.log('Título:', await page.title());

  console.log('\n=== Requisições API ===');
  apiRequests.forEach(r => console.log(r.method, r.url, r.postData ? r.postData.substring(0,300) : ''));

  // Verificar se há dados na página
  const pageText = await page.evaluate(() => document.body.innerText);
  console.log('\n=== Texto da página (primeiros 3000 chars) ===');
  console.log(pageText.substring(0, 3000));

  // Procurar por leilões na página
  const leiloes = await page.$$eval('.leilao, .item-leilao, .card-leilao, [class*="leilao"], .row-leilao, table tbody tr, .produto-item', els =>
    els.slice(0, 10).map(e => e.textContent?.trim().substring(0, 200))
  );
  console.log('\nPossíveis elementos de leilão:', leiloes);

  await browser.close();
}

exploreVip().catch(console.error);
