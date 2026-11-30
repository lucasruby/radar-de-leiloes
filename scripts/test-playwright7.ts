// Playwright test - trigger download via link click
import { chromium } from "playwright";
import * as fs from "fs";
import * as path from "path";

async function test() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    viewport: { width: 1920, height: 1080 },
    locale: 'pt-BR',
    acceptDownloads: true,
  });
  await context.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => undefined }); });
  const page = await context.newPage();
  console.log('🔐 Acessando site principal...');
  await page.goto('https://venda-imoveis.caixa.gov.br/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(10000);

  console.log('\n📥 Triggering CSV download via link...');

  // Set up download listener
  const downloadPromise = page.waitForEvent('download', { timeout: 30000 });

  // Create and click a download link
  await page.evaluate(() => {
    const link = document.createElement('a');
    link.href = 'https://venda-imoveis.caixa.gov.br/listaweb/Lista_imoveis_sp.csv';
    link.download = 'Lista_imoveis_sp.csv';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });

  try {
    const download = await downloadPromise;
    console.log('Download received:', download.suggestedFilename());

    // Save to temp file and read
    const tempPath = path.join('/tmp', download.suggestedFilename());
    await download.saveAs(tempPath);

    const csvText = fs.readFileSync(tempPath, 'utf-8');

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

    // Clean up
    fs.unlinkSync(tempPath);
  } catch (e) {
    console.log('Download event timeout or error:', e);
    // Check page content instead
    const content = await page.content();
    console.log('Page content length:', content.length);
    console.log('First 500 chars:', content.substring(0, 500));
  }

  await browser.close();
}

test().catch(console.error);