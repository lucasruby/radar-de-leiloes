// @ts-nocheck
import { chromium } from "playwright";

async function exploreVip() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const apiRequests: any[] = [];
  page.on('request', req => {
    const url = req.url();
    if (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('leilao') || url.includes('veiculo') || url.includes('imovel') || url.includes('busca')) {
      apiRequests.push({ url, method: req.method(), postData: req.postData() });
    }
  });

  await page.goto('https://www.vipleiloes.com.br', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3000);

  const links = await page.$$eval('a[href]', as => as.map(a => a.href).filter(h => h.includes('leilao') || h.includes('lote') || h.includes('busca') || h.includes('veiculo') || h.includes('imovel')));
  console.log('Links de leilao/busca:', links.slice(0, 15));

  console.log('\n=== Requisições API ===');
  apiRequests.forEach(r => console.log(r.method, r.url, r.postData ? r.postData.substring(0,300) : ''));

  // Tentar navegar para página de leilões
  const leiloesUrl = links.find(l => l.includes('leilao') && !l.includes('blog') && !l.includes('sobre'));
  if (leiloesUrl) {
    console.log('\n--- Navegando para:', leiloesUrl, '---');
    const apiRequests2: any[] = [];
    page.on('request', req => {
      const url = req.url();
      if (url.includes('api') || url.includes('search') || url.includes('lote') || url.includes('leilao') || url.includes('veiculo') || url.includes('imovel') || url.includes('busca')) {
        apiRequests2.push({ url, method: req.method(), postData: req.postData() });
      }
    });

    await page.goto(leiloesUrl, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);

    console.log('\n=== Requisições API (página leilões) ===');
    apiRequests2.forEach(r => console.log(r.method, r.url, r.postData ? r.postData.substring(0,300) : ''));
  }

  await browser.close();
}

exploreVip().catch(console.error);
