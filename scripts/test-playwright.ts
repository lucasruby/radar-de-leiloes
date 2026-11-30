// Simple Playwright test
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
  await browser.close();
}

test().catch(console.error);