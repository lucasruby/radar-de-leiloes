// Debug script to test Caixa CSV fetch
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

  console.log('--- After main page ---');
  const content1 = await page.content();
  console.log('Content length:', content1.length);
  console.log('Has validate.perfdrive:', content1.includes('validate.perfdrive'));

  console.log('\n📥 Fetching CSV via page.evaluate...');
  const csvText = await page.evaluate(async () => {
    const response = await fetch('https://venda-imoveis.caixa.gov.br/listaweb/Lista_imoveis_sp.csv', {
      credentials: 'include',
      headers: { 'Accept': 'text/csv,text/plain,*/*' }
    });
    return await response.text();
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
    console.log('First line cols:', lines[0].split(';').length, 'cols (semicolon)');
    console.log('First line cols:', lines[0].split(',').length, 'cols (comma)');
  }

  await browser.close();
}

test().catch(console.error);