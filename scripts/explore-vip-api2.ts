// @ts-nocheck
import { chromium } from "playwright";

async function testVipApi() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 }
  });

  const page = await context.newPage();

  // Primeiro acessar a página para obter cookies e passar pelo Cloudflare
  await page.goto('https://www.leilaovip.com.br/agenda', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(5000);

  // Agora chamar a API via page.evaluate (usa os cookies da sessão)
  const apiResponse = await page.evaluate(async () => {
    const formData = new URLSearchParams({
      'Filtro.LocalEstadoId': '',
      'Filtro.LocalCidade': '',
      'Filtro.ComitenteId': '',
      'Filtro.Segmento': '',
      'Filtro.EventoCodigo': '',
      'Filtro.CurrentPage': '1'
    });

    const response = await fetch('https://www.leilaovip.com.br/agenda?handler=pesquisarEventos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      },
      body: formData.toString(),
      credentials: 'include'
    });

    return await response.text();
  });

  console.log('=== Resposta da API ===');
  console.log(apiResponse.substring(0, 5000));

  // Tentar parsear JSON
  try {
    const json = JSON.parse(apiResponse);
    console.log('\n=== JSON Parsed ===');
    console.log(JSON.stringify(json, null, 2).substring(0, 5000));
  } catch (e) {
    console.log('\nNão é JSON, tentando extrair HTML...');
  }

  // Testar paginação - página 2
  const apiResponse2 = await page.evaluate(async () => {
    const formData = new URLSearchParams({
      'Filtro.LocalEstadoId': '',
      'Filtro.LocalCidade': '',
      'Filtro.ComitenteId': '',
      'Filtro.Segmento': '',
      'Filtro.EventoCodigo': '',
      'Filtro.CurrentPage': '2'
    });

    const response = await fetch('https://www.leilaovip.com.br/agenda?handler=pesquisarEventos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      },
      body: formData.toString(),
      credentials: 'include'
    });

    return await response.text();
  });

  console.log('\n=== Página 2 ===');
  console.log(apiResponse2.substring(0, 3000));

  await browser.close();
}

testVipApi().catch(console.error);
