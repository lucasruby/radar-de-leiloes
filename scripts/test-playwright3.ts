// Playwright test - navigate to CSV URL directly
import { chromium } from "playwright";

async function test() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'pt-BR',
  });
  await context.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => undefined }); });
  const page = await context.newPage();
  console.log('🔐 Acessando site principal...');
  await page.goto('https://venda-imoveis.caixa.gov.br/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(10000);

  console.log('\n📥 Navigating to CSV URL...');
  const response = await page.goto('https://venda-imoveis.caixa.gov.br/listaweb/Lista_imoveis_sp.csv', {
    waitUntil: 'domcontentloaded',
    timeout: 60000
  });

  console.log('Response status:', response?.status());
  console.log('Response headers:', response?.headers());

  await page.waitForTimeout(5000);

  // Get the text content
  const csvText = await page.evaluate(() => {
    const pre = document.querySelector('pre');
    if (pre && pre.textContent) {
      return pre.textContent;
    }
    return document.body.textContent || document.body.innerText || '';
  });

  console.log('--- CSV Response ---');
  console.log('Length:', csvText.length);
  console.log('First 500 chars:', csvText.substring(0, 500));
  console.log('Is HTML:', csvText.includes('<html') || csvText.includes('<HTML'));

  // Try parsing
  const lines = csvText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  console.log('\n--- Parsing attempt ---');
  console.log('Total lines:', lines.length);
  if (lines.length > 0) {
    console.log('First line:', lines[0]);
    console.log('First line cols (semicolon):', lines[0].split(';').length);
    console.log('First line cols (comma):', lines[0].split(',').length);
  }

  await browser.close();
}

test().catch(console.error);