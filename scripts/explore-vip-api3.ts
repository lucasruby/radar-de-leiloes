// @ts-nocheck
import { chromium } from "playwright";

async function testVipApi() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
    ]
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    extraHTTPHeaders: {
      'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
    }
  });

  // Stealth: remover navigator.webdriver
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    (window as any).chrome = { runtime: {} };
  });

  const page = await context.newPage();

  // Acessar com domcontentloaded (mais rápido)
  console.log('Acessando página...');
  try {
    await page.goto('https://www.leilaovip.com.br/agenda', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(8000); // Esperar Cloudflare resolver
  } catch (e) {
    console.log('Erro no goto:', e.message);
  }

  console.log('URL final:', page.url());
  console.log('Título:', await page.title());

  // Verificar se passou Cloudflare
  const content = await page.content();
  if (content.includes('challenge') || content.includes('Cloudflare') || content.includes('Just a moment')) {
    console.log('⚠️ Cloudflare detectado, esperando mais...');
    await page.waitForTimeout(15000);
  }

  // Chamar API via page.evaluate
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

  console.log('\n=== Resposta da API (página 1) ===');
  console.log(apiResponse.substring(0, 8000));

  // Testar página 2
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

  console.log('\n=== Resposta da API (página 2) ===');
  console.log(apiResponse2.substring(0, 5000));

  await browser.close();
}

testVipApi().catch(console.error);
