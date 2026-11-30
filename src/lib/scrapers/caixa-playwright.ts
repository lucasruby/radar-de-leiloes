// Scraper Playwright para venda-imoveis.caixa.gov.br
// Contorna proteção Radware usando navegador real

import { chromium, Browser, BrowserContext, Page, ElementHandle } from 'playwright';
import { db } from '@/lib/db';
import { calculateDiscountPct } from '@/lib/utils';
import { ScrapedLot, ScraperResult, ScraperError } from './types';

interface CaixaSearchForm {
  estado?: string;
  cidade?: string;
  modalidade?: string;
  financiamento?: string;
  tp_imovel?: string;
  quartos?: string;
  vg_garagem?: string;
  area_util?: string;
  faixa_vlr?: string;
}

export class CaixaPlaywrightScraper {
  private browser: BrowserContext | null = null;
  private page: Page | null = null;
  private errors: ScraperError[] = [];
  private startTime = 0;

  private readonly baseUrl = 'https://venda-imoveis.caixa.gov.br';
  private readonly searchUrl = 'https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis';
  private readonly maxPages: number;
  private readonly delayMs: number;
  private readonly headless: boolean;

  constructor(options: { maxPages?: number; delayMs?: number; headless?: boolean } = {}) {
    this.maxPages = options.maxPages ?? 50;
    this.delayMs = options.delayMs ?? 3000;
    this.headless = options.headless ?? false; // false ajuda a contornar bot protection
  }

  async initialize(): Promise<void> {
    console.log('[CaixaPlaywright] Iniciando browser...');

    // Usar persistent context para manter cookies/sessão
    const userDataDir = '/tmp/caixa-browser-profile';
    const fs = require('fs');
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }

    this.browser = await chromium.launchPersistentContext(userDataDir, {
      headless: this.headless,
      slowMo: 500,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
      ],
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      viewport: { width: 1366, height: 768 },
      deviceScaleFactor: 1,
      hasTouch: false,
      isMobile: false,
      colorScheme: 'light',
      reducedMotion: 'reduce',
      forcedColors: 'none',
      acceptDownloads: true,
    });

    // Injetar script para esconder automação em todas as páginas
    await this.browser.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      Object.defineProperty(navigator, 'plugins', {
        get: () => [
          { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer' },
          { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai' },
          { name: 'Native Client', filename: 'internal-nacl-plugin' },
        ],
      });
      Object.defineProperty(navigator, 'languages', { get: () => ['pt-BR', 'pt', 'en-US', 'en'] });
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
      Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    });

    // Pegar a primeira página ou criar nova
    const pages = this.browser.pages();
    this.page = pages.length > 0 ? pages[0] : await this.browser.newPage();

    // Aumentar timeout padrão
    this.page.setDefaultTimeout(120000);
    this.page.setDefaultNavigationTimeout(120000);

    // Interceptar requisições para debug
    this.page.on('response', response => {
      if (response.url().includes('busca-imovel') && response.status() >= 400) {
        console.log(`[DEBUG] Response ${response.status()}: ${response.url()}`);
      }
    });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
    }
  }

  // Type assertion for persistent context
  private getBrowser(): any {
    return this.browser;
  }

  private addError(step: ScraperError['step'], message: string, url?: string, lotRef?: string): void {
    this.errors.push({ step, message, url, lotRef, timestamp: new Date() });
    console.error(`[CaixaPlaywright] [${step}] ${message}`, url ? `(${url})` : '');
  }

  private async delay(ms?: number): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, ms ?? this.delayMs));
  }

  private async waitForResults(): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    // Aguardar resultados carregarem - tentar múltiplos seletores
    const selectors = [
      'table tbody tr',           // Tabela de resultados
      '.imovel-card',             // Cards de imóvel
      '[class*="resultado"]',     // Container de resultados
      'tr[onclick]',              // Linhas clicáveis
      'a[href*="detalhe"]',       // Links de detalhe
    ];

    for (const selector of selectors) {
      try {
        await this.page.waitForSelector(selector, { timeout: 10000 });
        console.log(`[CaixaPlaywright] Resultados encontrados com seletor: ${selector}`);
        return;
      } catch {
        // Continua tentando
      }
    }

    // Se não encontrou, tirar screenshot para debug
    await this.page.screenshot({ path: '/tmp/caixa-debug-no-results.png', fullPage: true });
    throw new Error('Resultados não carregaram - nenhum seletor conhecido encontrado');
  }

  async submitSearch(filters: CaixaSearchForm = {}): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    // Tentar acessar via www.caixa.gov.br primeiro (página institucional)
    // Isso pode estabelecer cookies/sessão necessários
    console.log('[CaixaPlaywright] Acessando portal Caixa principal...');
    try {
      await this.page.goto('https://www.caixa.gov.br/voce/habitacao/imoveis-venda/Paginas/default.aspx', {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });
      await this.delay(3000);
      console.log('[CaixaPlaywright] Portal Caixa título:', await this.page.title());
    } catch (e) {
      console.log('[CaixaPlaywright] Erro ao acessar portal Caixa:', e);
    }

    // Primeiro, acessar a página principal da Caixa Imóveis para estabelecer sessão/cookies
    console.log('[CaixaPlaywright] Acessando página principal da Caixa Imóveis...');
    await this.page.goto('https://venda-imoveis.caixa.gov.br', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });

    await this.delay(3000);

    const mainTitle = await this.page.title();
    console.log('[CaixaPlaywright] Página principal título:', mainTitle);

    // Se for bloqueado por Radware, aguardar resolução manual
    if (mainTitle.includes('Radware') || mainTitle.includes('Block')) {
      console.log('[CaixaPlaywright] ⚠️ Detectado bloqueio Radware na página principal!');
      console.log('[CaixaPlaywright] Aguardando 60s para resolução manual...');
      await this.page.waitForTimeout(60000);
    }

    // Agora acessar a página de busca
    console.log('[CaixaPlaywright] Acessando página de busca...');
    await this.page.goto(this.searchUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 120000
    });

    await this.delay(3000);

    // Debug: capturar HTML
    const html = await this.page.content();
    console.log('[CaixaPlaywright] HTML length:', html.length);
    console.log('[CaixaPlaywright] Page title:', await this.page.title());
    console.log('[CaixaPlaywright] Page URL:', this.page.url());
    console.log('[CaixaPlaywright] HTML preview (first 5000):', html.substring(0, 5000));

    // Salvar HTML para debug
    const fs = require('fs');
    fs.writeFileSync('/tmp/caixa-search-page.html', html);
    console.log('[CaixaPlaywright] HTML salvo em /tmp/caixa-search-page.html');

    await this.page.screenshot({ path: '/tmp/caixa-search-page.png', fullPage: true });
    console.log('[CaixaPlaywright] Screenshot salvo');

    // Verificar se ainda está no Radware
    const currentTitle = await this.page.title();
    if (currentTitle.includes('Radware') || currentTitle.includes('Block')) {
      console.log('[CaixaPlaywright] ⚠️ Ainda no Radware! Aguardando mais tempo...');
      console.log('[CaixaPlaywright] Aguardando 120s para resolução manual...');
      await this.page.waitForTimeout(120000);

      // Recarregar página
      await this.page.reload({ waitUntil: 'domcontentloaded' });
      await this.delay(3000);
    }

    // Aguardar formulário carregar - tentar múltiplos seletores
    const formSelectors = [
      'form[name="frmBusca"]',
      'form[id="frmBusca"]',
      'form[action*="busca-imovel"]',
      'form',
    ];

    let formFound = false;
    for (const selector of formSelectors) {
      try {
        await this.page.waitForSelector(selector, { timeout: 10000 });
        console.log(`[CaixaPlaywright] Formulário encontrado com: ${selector}`);
        formFound = true;
        break;
      } catch {
        // continua
      }
    }

    if (!formFound) {
      console.log('[CaixaPlaywright] Formulário não encontrado, listando todos os forms...');
      const forms = await this.page.$$eval('form', forms => forms.map(f => ({
        name: f.name,
        id: f.id,
        action: f.action,
        method: f.method,
        inputs: Array.from(f.querySelectorAll('input, select')).map(i => ({
          name: i.getAttribute('name'),
          type: i.getAttribute('type'),
          tag: i.tagName
        }))
      })));
      console.log('[CaixaPlaywright] Forms:', JSON.stringify(forms, null, 2));
      throw new Error('Formulário de busca não encontrado');
    }

    // Preencher filtros se fornecidos
    if (filters.estado) {
      await this.page.selectOption('select[name="cmb_estado"]', filters.estado);
      await this.delay(1000); // Aguardar carregar cidades
    }
    if (filters.cidade) {
      await this.page.selectOption('select[name="cmb_cidade"]', filters.cidade);
    }
    if (filters.modalidade) {
      await this.page.selectOption('select[name="cmb_modalidade"]', filters.modalidade);
    }
    if (filters.financiamento) {
      await this.page.selectOption('select[name="cmb_financiamento"]', filters.financiamento);
    }
    if (filters.tp_imovel) {
      await this.page.selectOption('select[name="cmb_tp_imovel"]', filters.tp_imovel);
    }
    if (filters.quartos) {
      await this.page.selectOption('select[name="cmb_quartos"]', filters.quartos);
    }
    if (filters.vg_garagem) {
      await this.page.selectOption('select[name="cmb_vg_garagem"]', filters.vg_garagem);
    }
    if (filters.area_util) {
      await this.page.selectOption('select[name="cmb_area_util"]', filters.area_util);
    }
    if (filters.faixa_vlr) {
      await this.page.selectOption('select[name="cmb_faixa_vlr"]', filters.faixa_vlr);
    }

    // Clicar em buscar
    const buscarBtn = await this.page.$('input[type="submit"][value*="Buscar"], button:has-text("Buscar"), input[name="btnBuscar"]');
    if (buscarBtn) {
      console.log('[CaixaPlaywright] Clicando em Buscar...');
      await buscarBtn.click();
    } else {
      // Tentar submeter o formulário diretamente
      await this.page.evaluate(() => {
        const form = document.querySelector('form');
        if (form) form.submit();
      });
    }

    // Aguardar redirecionamento e resultados
    await this.page.waitForLoadState('networkidle');
    await this.waitForResults();
  }

  async extractLotsFromCurrentPage(pageNum: number): Promise<ScrapedLot[]> {
    if (!this.page) throw new Error('Page not initialized');

    const lots: ScrapedLot[] = [];

    // Tentar diferentes estruturas de resultados
    // 1. Tabela tradicional
    const tableRows = await this.page.$$('table tbody tr, table tr[onclick], tr[data-id]');

    if (tableRows.length > 0) {
      console.log(`[CaixaPlaywright] Encontrados ${tableRows.length} linhas na tabela`);

      for (const row of tableRows) {
        const lot = await this.extractLotFromTableRow(row, pageNum);
        if (lot) lots.push(lot);
      }
    } else {
      // 2. Cards/Grid
      const cards = await this.page.$$('[class*="card"], [class*="imovel"], [class*="item"], article');
      console.log(`[CaixaPlaywright] Encontrados ${cards.length} cards`);

      for (const card of cards) {
        const lot = await this.extractLotFromCard(card, pageNum);
        if (lot) lots.push(lot);
      }
    }

    return lots;
  }

  private async extractLotFromTableRow(row: ElementHandle, pageNum: number): Promise<ScrapedLot | null> {
    try {
      const cells = await row.$$('td');
      if (cells.length < 4) return null;

      const cellTexts = await Promise.all(cells.map(c => c.innerText()));
      const cellHtmls = await Promise.all(cells.map(c => c.innerHTML()));

      // Mapear colunas baseado na estrutura típica
      // Ajustar índices conforme necessário
      let source_lot_ref = '';
      let title = '';
      let city = '';
      let state = '';
      let appraisal_value = 0;
      let minimum_bid = 0;
      let auction_date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      let image_url: string | undefined;
      let detail_url: string | undefined;

      // Procurar link de detalhe
      const detailLink = await row.$('a[href*="detalhe"], a[href*="imovel"], a[onclick]');
      if (detailLink) {
        const href = await detailLink.getAttribute('href');
        if (href) {
          detail_url = href.startsWith('http') ? href : `${this.baseUrl}${href}`;
        }
      }

      // Extrair dados das células
      for (let i = 0; i < cellTexts.length; i++) {
        const text = cellTexts[i].trim();
        const html = cellHtmls[i];

        // Matrícula/Referência (geralmente primeira coluna)
        if (i === 0 && text.match(/[\d\-\/]+/)) {
          source_lot_ref = text;
        }

        // Título/Descrição
        if (text.length > 10 && !title && !text.match(/^\d+[.,]\d+$/)) {
          title = text;
        }

        // Cidade/Estado
        const locMatch = text.match(/([A-Za-zÀ-ÿ\s]+)\s*\/\s*([A-Z]{2})/);
        if (locMatch && !city) {
          city = locMatch[1].trim();
          state = locMatch[2].trim();
        }

        // Valores
        const valueMatch = text.match(/[\d\.]+,\d{2}/);
        if (valueMatch) {
          const val = this.parseBrazilianCurrency(valueMatch[0]);
          if (val > 0) {
            if (!appraisal_value || val > appraisal_value) {
              appraisal_value = val;
            } else if (!minimum_bid || val < minimum_bid) {
              minimum_bid = val;
            }
          }
        }

        // Imagem
        const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (imgMatch && !image_url) {
          image_url = imgMatch[1].startsWith('http') ? imgMatch[1] : `${this.baseUrl}${imgMatch[1]}`;
        }
      }

      // Se não tem referência, gerar uma
      if (!source_lot_ref) {
        source_lot_ref = `CAIXA-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
      }

      // Se não tem cidade/estado, tentar extrair do título
      if ((!city || !state) && title) {
        const locMatch = title.match(/([A-Za-zÀ-ÿ\s]+)\s*\/\s*([A-Z]{2})/);
        if (locMatch) {
          city = city || locMatch[1].trim();
          state = state || locMatch[2].trim();
        }
      }

      if (!city || !state || !appraisal_value || !minimum_bid) {
        console.log(`[CaixaPlaywright] Lote incompleto ignorado:`, { source_lot_ref, title, city, state, appraisal_value, minimum_bid });
        return null;
      }

      return {
        source_lot_ref,
        title: title || `Imóvel ${city}/${state}`,
        appraisal_value,
        minimum_bid,
        state,
        city,
        auction_date,
        auction_modality: 'online',
        edital_url: detail_url,
        image_url,
        attributes: {},
        raw_payload: { page_num: pageNum, cells: cellTexts },
      };
    } catch (error) {
      this.addError('list', `Erro ao extrair da linha: ${error}`);
      return null;
    }
  }

  private async extractLotFromCard(card: ElementHandle, pageNum: number): Promise<ScrapedLot | null> {
    try {
      const html = await card.innerHTML();
      const text = await card.innerText();

      // Link de detalhe
      const detailLink = await card.$('a[href*="detalhe"], a[href*="imovel"]');
      let detail_url: string | undefined;
      if (detailLink) {
        const href = await detailLink.getAttribute('href');
        if (href) detail_url = href.startsWith('http') ? href : `${this.baseUrl}${href}`;
      }

      // Referência
      const refMatch = text.match(/(?:matr[ií]cula|refer[eê]ncia|c[oó]digo)[:\s]*([A-Z0-9\-\/]+)/i) ||
                       html.match(/(?:matr[ií]cula|refer[eê]ncia|c[oó]digo)[:\s]*([A-Z0-9\-\/]+)/i);
      const source_lot_ref = refMatch?.[1]?.trim() || `CAIXA-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;

      // Título
      const titleMatch = text.match(/([A-Za-zÀ-ÿ\s]+)\s*\/\s*([A-Z]{2})/);
      let city = titleMatch?.[1]?.trim() || '';
      let state = titleMatch?.[2]?.trim() || '';
      let title = text.split('\n')[0].trim().substring(0, 200);

      // Valores
      const values = text.match(/[\d\.]+,\d{2}/g) || [];
      let appraisal_value = 0;
      let minimum_bid = 0;

      for (const v of values) {
        const val = this.parseBrazilianCurrency(v);
        if (val > appraisal_value) appraisal_value = val;
        else if (val > 0 && (!minimum_bid || val < minimum_bid)) minimum_bid = val;
      }

      // Imagem
      const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
      const image_url = imgMatch?.[1]?.startsWith('http') ? imgMatch[1] :
                        imgMatch?.[1] ? `${this.baseUrl}${imgMatch[1]}` : undefined;

      if (!city || !state || !appraisal_value || !minimum_bid) {
        return null;
      }

      return {
        source_lot_ref,
        title: title || `Imóvel ${city}/${state}`,
        appraisal_value,
        minimum_bid,
        state,
        city,
        auction_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        auction_modality: 'online',
        edital_url: detail_url,
        image_url,
        attributes: {},
        raw_payload: { page_num: pageNum, card_text: text.substring(0, 1000) },
      };
    } catch (error) {
      this.addError('list', `Erro ao extrair do card: ${error}`);
      return null;
    }
  }

  async scrapeDetailPage(detailUrl: string): Promise<Partial<ScrapedLot>> {
    if (!this.page) throw new Error('Page not initialized');

    const result: Partial<ScrapedLot> = {};

    try {
      console.log(`[CaixaPlaywright] Buscando detalhes: ${detailUrl}`);
      await this.page.goto(detailUrl, { waitUntil: 'networkidle', timeout: 60000 });
      await this.delay(1000);

      const html = await this.page.content();
      const text = await this.page.innerText('body');

      // Descrição completa
      const descSelectors = [
        '[class*="descricao"]',
        '[class*="detalhes"]',
        '[id*="detalhe"]',
        'section',
        'article',
      ];

      for (const sel of descSelectors) {
        const el = await this.page.$(sel);
        if (el) {
          const desc = await el.innerText();
          if (desc.length > 100) {
            result.description = desc.trim().substring(0, 5000);
            break;
          }
        }
      }

      // Endereço
      const addrMatch = text.match(/(?:endere[cç]o|localiza[cç][aã]o)[:\s]*([^\n]+)/i);
      if (addrMatch) result.address = addrMatch[1].trim();

      // Bairro
      const neighMatch = text.match(/(?:bairro|distrito)[:\s]*([^\n]+)/i);
      if (neighMatch) result.neighborhood = neighMatch[1].trim();

      // Área, quartos, vagas, tipo
      const areaMatch = text.match(/(?:[aá]rea|metragem)[^\d]*(\d+(?:[.,]\d+)?)\s*m?[²2]/i);
      const bedroomsMatch = text.match(/(?:quartos?|dormit[oó]rios?)[^\d]*(\d+)/i);
      const parkingMatch = text.match(/(?:vagas?|garagens?)[^\d]*(\d+)/i);
      const typeMatch = text.match(/(?:tipo|esp[eé]cie)[^\w]*([^\n]+)/i);

      const attributes: Record<string, unknown> = {};
      if (areaMatch) attributes.area_m2 = parseFloat(areaMatch[1].replace(',', '.'));
      if (bedroomsMatch) attributes.bedrooms = parseInt(bedroomsMatch[1]);
      if (parkingMatch) attributes.parking_spaces = parseInt(parkingMatch[1]);
      if (typeMatch) attributes.property_type = typeMatch[1].trim().toLowerCase();

      // Ocupação
      const occMatch = text.match(/(?:ocupa[cç][aã]o|situa[cç][aã]o)[^\w]*(livre|ocupado|desocupado)/i);
      if (occMatch) {
        attributes.occupancy_status = occMatch[1].toLowerCase() === 'livre' ? 'free' : 'occupied';
      }

      if (Object.keys(attributes).length > 0) {
        result.attributes = attributes;
      }

      // Imagens da galeria
      const images: string[] = [];
      const imgElements = await this.page.$$('img[src*="imoveis"], img[src*="imovel"], img[src*="foto"], [class*="galeria"] img, [class*="slider"] img');
      for (const img of imgElements) {
        const src = await img.getAttribute('src');
        if (src && src.includes('http') && !src.includes('icon') && !src.includes('logo')) {
          images.push(src);
        }
      }
      if (images.length > 0) {
        result.image_url = images[0]; // Primeira imagem
        result.attributes = { ...result.attributes, gallery_images: images };
      }

      // PDF do edital
      const pdfLink = await this.page.$('a[href$=".pdf"], a[href*=".pdf"]');
      if (pdfLink) {
        const href = await pdfLink.getAttribute('href');
        if (href) {
          result.edital_pdf_url = href.startsWith('http') ? href : `${this.baseUrl}${href}`;
        }
      }

      result.raw_payload = { detail_html: html.substring(0, 15000), detail_url: detailUrl, edital_pdf_url: result.edital_pdf_url };

    } catch (error) {
      this.addError('detail', `Erro ao buscar detalhes: ${error}`, detailUrl);
    }

    return result;
  }

  async goToNextPage(): Promise<boolean> {
    if (!this.page) return false;

    try {
      // Tentar diferentes seletores de paginação
      const nextSelectors = [
        'a:has-text("Próxima")',
        'a:has-text("Próximo")',
        'a:has-text(">")',
        'a[title*="Próxima"]',
        '.pagination a:last-child',
        '[class*="paginacao"] a:last-child',
        'input[name="hdnPagNum"]', // Hidden input com página atual
      ];

      for (const selector of nextSelectors) {
        const el = await this.page.$(selector);
        if (el) {
          const isHidden = await el.getAttribute('type') === 'hidden';
          if (isHidden) {
            // É input hidden - incrementar valor e submeter
            const currentPage = await el.getAttribute('value') || '1';
            const nextPage = parseInt(currentPage) + 1;
            await this.page.evaluate(([sel, val]) => {
              const input = document.querySelector(sel) as HTMLInputElement;
              if (input) input.value = val;
            }, [selector, nextPage.toString()]);

            // Submeter formulário
            await this.page.evaluate(() => {
              const form = document.querySelector('form');
              if (form) form.submit();
            });
          } else {
            await el.click();
          }

          await this.page.waitForLoadState('networkidle');
          await this.waitForResults();
          return true;
        }
      }

      // Verificar se há input hidden de paginação
      const pageInput = await this.page.$('input[name="hdnPagNum"]');
      if (pageInput) {
        const currentPage = await pageInput.getAttribute('value') || '1';
        const nextPage = parseInt(currentPage) + 1;
        await this.page.evaluate(([val]) => {
          const input = document.querySelector('input[name="hdnPagNum"]') as HTMLInputElement;
          if (input) input.value = val;
        }, [nextPage.toString()]);

        await this.page.evaluate(() => {
          const form = document.querySelector('form');
          if (form) form.submit();
        });

        await this.page.waitForLoadState('networkidle');
        await this.waitForResults();
        return true;
      }

      return false;
    } catch (error) {
      this.addError('list', `Erro ao ir para próxima página: ${error}`);
      return false;
    }
  }

  private async saveLot(lot: ScrapedLot): Promise<boolean> {
    try {
      const discountPct = calculateDiscountPct(lot.appraisal_value, lot.minimum_bid);

      await db.lot.upsert({
        where: {
          source_source_lot_ref: {
            source: 'caixa',
            source_lot_ref: lot.source_lot_ref,
          },
        },
        update: {
          title: lot.title,
          description: lot.description,
          appraisal_value: lot.appraisal_value,
          minimum_bid: lot.minimum_bid,
          discount_pct: discountPct,
          state: lot.state,
          city: lot.city,
          neighborhood: lot.neighborhood,
          address: lot.address,
          auction_date: lot.auction_date,
          auction_modality: lot.auction_modality,
          edital_url: lot.edital_url,
          image_url: lot.image_url,
          attributes: lot.attributes as any,
          raw_payload: lot.raw_payload as any,
          updated_at: new Date(),
        },
        create: {
          source: 'caixa',
          source_lot_ref: lot.source_lot_ref,
          asset_type: 'property',
          title: lot.title,
          description: lot.description,
          appraisal_value: lot.appraisal_value,
          minimum_bid: lot.minimum_bid,
          discount_pct: discountPct,
          state: lot.state,
          city: lot.city,
          neighborhood: lot.neighborhood,
          address: lot.address,
          auction_date: lot.auction_date,
          auction_modality: lot.auction_modality,
          edital_url: lot.edital_url,
          image_url: lot.image_url,
          attributes: lot.attributes as any,
          raw_payload: lot.raw_payload as any,
        },
      });
      return true;
    } catch (error) {
      this.addError('save', `Erro ao salvar lote ${lot.source_lot_ref}: ${error}`, undefined, lot.source_lot_ref);
      return false;
    }
  }

  private parseBrazilianCurrency(str: string): number {
    const cleaned = str.replace(/\./g, '').replace(',', '.');
    const value = parseFloat(cleaned);
    return isNaN(value) ? 0 : value;
  }

  async run(filters: CaixaSearchForm = {}): Promise<ScraperResult> {
    this.startTime = Date.now();
    this.errors = [];
    const allLots: ScrapedLot[] = [];
    let savedCount = 0;

    try {
      await this.initialize();
      await this.submitSearch(filters);

      for (let page = 1; page <= this.maxPages; page++) {
        console.log(`[CaixaPlaywright] Processando página ${page}/${this.maxPages}...`);

        const pageLots = await this.extractLotsFromCurrentPage(page);

        if (pageLots.length === 0) {
          console.log(`[CaixaPlaywright] Nenhum lote na página ${page}, parando.`);
          break;
        }

        console.log(`[CaixaPlaywright] Encontrados ${pageLots.length} lotes na página ${page}`);

        for (const lot of pageLots) {
          // Buscar detalhes se houver URL
          if (lot.edital_url) {
            try {
              const detailData = await this.scrapeDetailPage(lot.edital_url);
              Object.assign(lot, detailData);
            } catch (error) {
              this.addError('detail', `Erro ao buscar detalhes: ${error}`, lot.edital_url, lot.source_lot_ref);
            }
            await this.delay(500);
          }

          const saved = await this.saveLot(lot);
          if (saved) savedCount++;
          allLots.push(lot);
        }

        // Próxima página
        if (page < this.maxPages) {
          const hasNext = await this.goToNextPage();
          if (!hasNext) {
            console.log('[CaixaPlaywright] Sem mais páginas.');
            break;
          }
          await this.delay();
        }
      }

    } catch (error) {
      this.addError('list', `Erro fatal: ${error}`);
    } finally {
      await this.close();
    }

    const durationMs = Date.now() - this.startTime;
    console.log(`[CaixaPlaywright] Concluído: ${savedCount}/${allLots.length} lotes salvos em ${(durationMs / 1000).toFixed(1)}s`);

    return {
      success: this.errors.length === 0,
      lots: allLots,
      errors: this.errors,
      stats: {
        totalFound: allLots.length,
        totalSaved: savedCount,
        totalErrors: this.errors.length,
        durationMs,
      },
    };
  }
}

// Helper function
export async function runCaixaPlaywrightScraper(options: {
  maxPages?: number;
  delayMs?: number;
  headless?: boolean;
  filters?: CaixaSearchForm;
} = {}) {
  const scraper = new CaixaPlaywrightScraper({
    maxPages: options.maxPages,
    delayMs: options.delayMs,
    headless: options.headless,
  });
  return await scraper.run(options.filters);
}