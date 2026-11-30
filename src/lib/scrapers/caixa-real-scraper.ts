import "dotenv/config";
import { chromium, Page, Browser, BrowserContext } from "playwright";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

export interface ScraperConfig {
  maxPages: number;
  headless: boolean;
  delayMs: number;
  estado?: string;
  cidade?: string;
  modalidade?: string;
}

export interface ScraperResult {
  success: boolean;
  stats: {
    totalFound: number;
    totalSaved: number;
    totalErrors: number;
  };
  errors: Array<{
    step: string;
    message: string;
    url?: string;
    lotRef?: string;
  }>;
}

interface LotData {
  externalId: string;
  title: string;
  description: string | null;
  propertyType: string;
  state: string;
  city: string;
  neighborhood: string | null;
  address: string | null;
  zipCode: string | null;
  latitude: number | null;
  longitude: number | null;
  totalArea: number | null;
  builtArea: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  parkingSpaces: number | null;
  appraisalValue: number | null;
  minimumBid: number | null;
  discountPercent: number | null;
  auctionDate: Date | null;
  auctionDate1: string | null; // Raw string from page
  auctionDate2: string | null; // Raw string from page
  auctionType: string | null;
  auctionNumber: string | null;
  matricula: string | null;
  comarca: string | null;
  oficio: string | null;
  inscricaoImobiliaria: string | null;
  imageUrl: string | null;  // Single image URL (first image)
  imageUrls: string[];       // All image URLs stored in attributes JSON
  sourceUrl: string;
}

function parseCurrency(value: string): number | null {
  const cleaned = value.replace(/[R$\s.]/g, "").replace(",", ".");
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

function parseArea(value: string): number | null {
  const match = value.match(/([\d.,]+)\s*m2/i);
  if (!match) return null;
  const num = parseFloat(match[1].replace(",", "."));
  return isNaN(num) ? null : num;
}

function parseDateBR(value: string): Date | null {
  // Format: DD/MM/YYYY
  const match = value.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return null;
  const [_, day, month, year] = match;
  return new Date(`${year}-${month}-${day}`);
}

async function extractDetailPage(page: Page, lotId: string): Promise<Partial<LotData> | null> {
  try {
    // Wait for the detail content to load
    await page.waitForSelector('#dadosImovel', { timeout: 10000 });

    const html = await page.content();

    // Extract data using DOM evaluation
    const data = await page.evaluate((lotId) => {
      const result: any = { externalId: lotId };

      // Title
      const titleEl = document.querySelector('#dadosImovel h5');
      if (titleEl) {
        // Remove hidden inputs from text
        const clone = titleEl.cloneNode(true) as HTMLElement;
        clone.querySelectorAll('input').forEach(el => el.remove());
        result.title = clone.innerText.trim();
      }

      // Values section
      const valueText = (document.querySelector('#dadosImovel .content p') as HTMLElement)?.innerText || '';
      const valorAvaliacaoMatch = valueText.match(/Valor de avaliação:\s*R\$\s*([\d.,]+)/);
      const valorMin1Match = valueText.match(/Valor mínimo de venda 1º Leilão:\s*R\$\s*([\d.,]+)/);
      const valorMin2Match = valueText.match(/Valor mínimo de venda 2º Leilão:\s*R\$\s*([\d.,]+)/);

      if (valorAvaliacaoMatch) result.appraisalValue = valorAvaliacaoMatch[1];
      if (valorMin1Match) result.minimumBid = valorMin1Match[1];
      if (valorMin2Match) result.secondAuctionBid = valorMin2Match[1];

      // Property details from left column
      const leftCol = document.querySelector('#dadosImovel .control-span-6_12:first-of-type');
      if (leftCol) {
        const text = (leftCol as HTMLElement).innerText;

        const tipoMatch = text.match(/Tipo de imóvel:\s*([^\n]+)/);
        const numeroMatch = text.match(/Número do imóvel:\s*([^\n]+)/);
        const matriculaMatch = text.match(/Matrícula\(s\):\s*([^\n]+)/);
        const comarcaMatch = text.match(/Comarca:\s*([^\n]+)/);
        const oficioMatch = text.match(/Ofício:\s*([^\n]+)/);
        const inscricaoMatch = text.match(/Inscrição imobiliária:\s*([^\n]+)/);

        if (tipoMatch) result.propertyType = tipoMatch[1].trim();
        if (numeroMatch) result.externalId = numeroMatch[1].trim().replace(/[^0-9]/g, '');
        if (matriculaMatch) result.matricula = matriculaMatch[1].trim();
        if (comarcaMatch) result.comarca = comarcaMatch[1].trim();
        if (oficioMatch) result.oficio = oficioMatch[1].trim();
        if (inscricaoMatch) result.inscricaoImobiliaria = inscricaoMatch[1].trim();
      }

      // Areas from second column
      const areaCol = document.querySelector('#dadosImovel .control-span-6_12:nth-of-type(2)');
      if (areaCol) {
        const text = (areaCol as HTMLElement).innerText;
        const areaTotalMatch = text.match(/Área total\s*=\s*([^\n]+)/i);
        const areaTerrenoMatch = text.match(/Área do terreno\s*=\s*([^\n]+)/i);
        if (areaTotalMatch) result.totalArea = areaTotalMatch[1].trim();
        if (areaTerrenoMatch) result.builtArea = areaTerrenoMatch[1].trim(); // using builtArea for terreno
      }

      // Auction info
      const relatedBox = document.querySelector('.related-box');
      if (relatedBox) {
        const text = (relatedBox as HTMLElement).innerText;

        const editalMatch = text.match(/Edital:\s*([^\n]+)/);
        const itemMatch = text.match(/Número do item:\s*([^\n]+)/);
        const leiloeiroMatch = text.match(/Leiloeiro\(a\):\s*([^\n]+)/);
        const data1Match = text.match(/Data do 1º Leilão\s*-\s*([^\n]+)/);
        const data2Match = text.match(/Data do 2º Leilão\s*-\s*([^\n]+)/);

        // Address
        const enderecoMatch = text.match(/Endereço:\s*([\s\S]*?)(?:\n\n|FORMAS DE PAGAMENTO|DESCRIÇÃO)/i);

        if (editalMatch) result.auctionNumber = editalMatch[1].trim();
        if (itemMatch) result.auctionItem = itemMatch[1].trim();
        if (leiloeiroMatch) result.auctioneer = leiloeiroMatch[1].trim();
        if (data1Match) result.auctionDate1 = data1Match[1].trim();
        if (data2Match) result.auctionDate2 = data2Match[1].trim();
        if (enderecoMatch) result.address = enderecoMatch[1].trim().replace(/\s+/g, ' ');

        // Description
        const descMatch = text.match(/Descrição:\s*([\s\S]*?)(?:\n\n|FORMAS DE PAGAMENTO)/i);
        if (descMatch) result.description = descMatch[1].trim();

        // Payment info
        const pagamentoMatch = text.match(/FORMAS DE PAGAMENTO ACEITAS:([\s\S]*?)(?:\n\n|REGRAS)/i);
        if (pagamentoMatch) result.paymentInfo = pagamentoMatch[1].trim();
      }

      // Images
      const images: string[] = [];
      const thumbnails = document.querySelectorAll('.thumbnails img');
      thumbnails.forEach(img => {
        const src = (img as HTMLImageElement).src;
        if (src && src.includes('/fotos/F')) {
          images.push(src);
        }
      });

      // Also check preview image
      const preview = document.querySelector('#preview') as HTMLImageElement;
      if (preview && preview.src && preview.src.includes('/fotos/F')) {
        if (!images.includes(preview.src)) {
          images.unshift(preview.src); // Put main image first
        }
      }

      result.imageUrls = images;

      // Extract state/city from hidden fields
      const hdnEstado = document.querySelector('#hdn_estado') as HTMLInputElement;
      const hdnCidade = document.querySelector('#hdn_cidade') as HTMLInputElement;
      const hdnBairro = document.querySelector('#hdn_bairro') as HTMLInputElement;

      if (hdnEstado) result.state = hdnEstado.value;
      if (hdnCidade) result.city = hdnCidade.value;
      if (hdnBairro) result.neighborhood = hdnBairro.value;

      return result;
    }, lotId);

    return data;
  } catch (error) {
    console.error(`Erro ao extrair detalhes do imóvel ${lotId}:`, error);
    return null;
  }
}

async function getLotIdsFromSearchPage(page: Page): Promise<string[]> {
  try {
    // The lot IDs are in hidden fields hdnImov1 through hdnImov18
    const ids = await page.evaluate(() => {
      const allIds: string[] = [];
      for (let i = 1; i <= 18; i++) {
        const input = document.querySelector(`#hdnImov${i}`) as HTMLInputElement;
        if (input && input.value) {
          // Split by underscore
          const parts = input.value.split('_').filter(p => p && p !== '0');
          allIds.push(...parts);
        }
      }
      return [...new Set(allIds)]; // Remove duplicates
    });
    return ids;
  } catch (error) {
    console.error('Erro ao obter IDs dos imóveis:', error);
    return [];
  }
}

async function goToNextPage(page: Page, currentPage: number): Promise<boolean> {
  try {
    // Check if there's a next page by looking at hdnQtdPag and hdnPagNum
    const pagination = await page.evaluate(() => {
      const qtdPag = parseInt((document.querySelector('#hdnQtdPag') as HTMLInputElement)?.value || '0');
      const pagNum = parseInt((document.querySelector('#hdnPagNum') as HTMLInputElement)?.value || '0');
      return { qtdPag, pagNum, hasNext: pagNum < qtdPag };
    });

    if (!pagination.hasNext) {
      return false;
    }

    // Click next page button or submit form with next page number
    const nextPageNum = currentPage + 1;
    await page.evaluate((pageNum) => {
      const hdnPagNum = document.querySelector('#hdnPagNum') as HTMLInputElement;
      if (hdnPagNum) {
        hdnPagNum.value = String(pageNum);
      }
      const form = document.querySelector('form') as HTMLFormElement;
      if (form) {
        form.submit();
      }
    }, nextPageNum);

    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);
    return true;
  } catch (error) {
    console.error('Erro ao ir para próxima página:', error);
    return false;
  }
}

async function scrapeLotDetail(page: Page, lotId: string, config: ScraperConfig, imageHandler?: ImageHandler): Promise<LotData | null> {
  try {
    // Submit the detalhe-imovel form with the lot ID
    await page.evaluate((id) => {
      // Set the hdnimovel field
      const hdnImovel = document.querySelector('#hdnimovel') as HTMLInputElement;
      if (hdnImovel) {
        hdnImovel.value = id;
      }

      // Set hdnorigem
      const hdnOrigem = document.querySelector('#hdnorigem') as HTMLInputElement;
      if (hdnOrigem) {
        hdnOrigem.value = 'buscaimovel';
      }

      // Submit to detalhe-imovel.asp
      const form = document.querySelector('#frm_detalhe') as HTMLFormElement;
      if (form) {
        form.action = 'detalhe-imovel.asp';
        form.submit();
      }
    }, lotId);

    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(config.delayMs);

    // Extract detail data
    const detailData = await extractDetailPage(page, lotId);
    if (!detailData) return null;

    // Parse and structure the data
    const lotData: LotData = {
      externalId: detailData.externalId || lotId,
      title: detailData.title || `Imóvel ${lotId}`,
      description: detailData.description || null,
      propertyType: detailData.propertyType || 'Não informado',
      state: detailData.state || 'SP',
      city: detailData.city || '',
      neighborhood: detailData.neighborhood || null,
      address: detailData.address || null,
      zipCode: null, // Not directly available
      latitude: null,
      longitude: null,
      totalArea: detailData.totalArea ? parseArea(String(detailData.totalArea)) : null,
      builtArea: detailData.builtArea ? parseArea(String(detailData.builtArea)) : null,
      bedrooms: null,
      bathrooms: null,
      parkingSpaces: null,
      appraisalValue: detailData.appraisalValue ? parseCurrency(String(detailData.appraisalValue)) : null,
      minimumBid: detailData.minimumBid ? parseCurrency(String(detailData.minimumBid)) : null,
      discountPercent: null, // Calculate if we have both values
      auctionDate: detailData.auctionDate1 ? parseDateBR(String(detailData.auctionDate1).split(' ')[0]) : null,
      auctionDate1: detailData.auctionDate1 || null,
      auctionDate2: detailData.auctionDate2 || null,
      auctionType: 'Leilão SFI',
      auctionNumber: detailData.auctionNumber || null,
      matricula: detailData.matricula || null,
      comarca: detailData.comarca || null,
      oficio: detailData.oficio || null,
      inscricaoImobiliaria: detailData.inscricaoImobiliaria || null,
      imageUrl: detailData.imageUrls?.[0] || null,
      imageUrls: detailData.imageUrls || [],
      sourceUrl: page.url(),
    };

    // Process images with ImageHandler if provided
    if (imageHandler && lotData.imageUrls.length > 0) {
      console.log(`  🖼️  Processando ${lotData.imageUrls.length} imagens...`);
      const processedImages = await imageHandler.processImages(lotData.imageUrls, page);
      const localPaths: string[] = [];
      processedImages.forEach((localPath, originalUrl) => {
        if (localPath) localPaths.push(localPath);
      });
      if (localPaths.length > 0) {
        lotData.imageUrl = localPaths[0];
        lotData.imageUrls = localPaths;
        console.log(`  ✅ ${localPaths.length} imagens baixadas e cacheadas`);
      }
    }

    // Calculate discount if we have both values
    if (lotData.appraisalValue && lotData.minimumBid && lotData.appraisalValue > 0) {
      lotData.discountPercent = Math.round(((lotData.appraisalValue - lotData.minimumBid) / lotData.appraisalValue) * 100);
    }

    return lotData;
  } catch (error) {
    console.error(`Erro ao fazer scraping do lote ${lotId}:`, error);
    return null;
  }
}

async function saveLotToDb(lotData: LotData): Promise<boolean> {
  try {
    // Check if lot already exists by source + source_lot_ref
    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: 'caixa',
          source_lot_ref: lotData.externalId,
        }
      },
    });

    // Prepare attributes JSON with extra fields
    const attributes = {
      matricula: lotData.matricula,
      comarca: lotData.comarca,
      oficio: lotData.oficio,
      inscricaoImobiliaria: lotData.inscricaoImobiliaria,
      auctionNumber: lotData.auctionNumber,
      neighborhood: lotData.neighborhood,
      address: lotData.address,
      zipCode: lotData.zipCode,
      latitude: lotData.latitude,
      longitude: lotData.longitude,
      totalArea: lotData.totalArea,
      builtArea: lotData.builtArea,
      bedrooms: lotData.bedrooms,
      bathrooms: lotData.bathrooms,
      parkingSpaces: lotData.parkingSpaces,
      appraisalValue: lotData.appraisalValue,
      discountPercent: lotData.discountPercent,
      allImages: lotData.imageUrls,
      sourceUrl: lotData.sourceUrl,
    };

    if (existing) {
      // Update existing
      await db.lot.update({
        where: {
          source_source_lot_ref: {
            source: 'caixa',
            source_lot_ref: lotData.externalId,
          }
        },
        data: {
          title: lotData.title,
          description: lotData.description,
          asset_type: 'property',
          state: lotData.state,
          city: lotData.city,
          appraisal_value: lotData.appraisalValue ? new Prisma.Decimal(lotData.appraisalValue) : null,
          minimum_bid: lotData.minimumBid ? new Prisma.Decimal(lotData.minimumBid) : null,
          discount_pct: lotData.discountPercent ? new Prisma.Decimal(lotData.discountPercent) : null,
          auction_date: lotData.auctionDate || new Date(),
          auction_modality: lotData.auctionType || 'online',
          image_url: lotData.imageUrl,
          attributes: attributes as any,
          updated_at: new Date(),
        },
      });
      console.log(`  🔄 Atualizado: ${lotData.externalId} - ${lotData.title}`);
    } else {
      // Create new
      await db.lot.create({
        data: {
          source: 'caixa',
          source_lot_ref: lotData.externalId,
          asset_type: 'property',
          title: lotData.title,
          description: lotData.description,
          state: lotData.state,
          city: lotData.city,
          appraisal_value: lotData.appraisalValue ? new Prisma.Decimal(lotData.appraisalValue) : null,
          minimum_bid: lotData.minimumBid ? new Prisma.Decimal(lotData.minimumBid) : null,
          discount_pct: lotData.discountPercent ? new Prisma.Decimal(lotData.discountPercent) : null,
          auction_date: lotData.auctionDate || new Date(),
          auction_modality: lotData.auctionType || 'online',
          image_url: lotData.imageUrl,
          attributes: attributes as any,
          raw_payload: { sourceUrl: lotData.sourceUrl } as any,
        },
      });
      console.log(`  ✅ Salvo: ${lotData.externalId} - ${lotData.title}`);
    }
    return true;
  } catch (error) {
    console.error(`Erro ao salvar lote ${lotData.externalId}:`, error);
    return false;
  }
}

export async function runCaixaRealScraper(config: ScraperConfig): Promise<ScraperResult> {
  const result: ScraperResult = {
    success: false,
    stats: { totalFound: 0, totalSaved: 0, totalErrors: 0 },
    errors: [],
  };

  let browser: Browser | null = null;
  let context: BrowserContext | null = null;

  try {
    console.log('🚀 Iniciando scraper REAL da Caixa (Playwright)...');
    console.log(`📄 Máximo de páginas: ${config.maxPages}`);
    console.log(`🖥️  Headless: ${config.headless}`);
    if (config.estado) console.log(`🗺️  Estado: ${config.estado}`);

    // Use persistent context to maintain cookies/session and avoid bot detection
    const userDataDir = '/tmp/playwright-caixa-session';
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: config.headless,
      slowMo: config.headless ? 0 : 500,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
      ],
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1366, height: 768 },
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
    });

    const page = context.pages()[0] || await context.newPage();

    // Initialize ImageHandler for downloading and caching images
    const imageHandler = new ImageHandler({
      cacheDir: '.cache/images',
      maxSizeBytes: 10 * 1024 * 1024,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      parallelDownloads: 3,
      timeoutMs: 15000,
      optimize: { maxWidth: 1920, maxHeight: 1080, quality: 80, format: 'webp' },
    });

    // Block unnecessary resources to speed up
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.includes('google') || url.includes('analytics') || url.includes('gtm') ||
          url.includes('clarity') || url.includes('goadopt') || url.includes('pure.cloud') ||
          url.includes('sae1.pure.cloud') || url.includes('axeptio') || url.includes('disclaimer') ||
          url.includes('facebook') || url.includes('twitter') || url.includes('youtube') ||
          url.endsWith('.css') || url.endsWith('.woff') || url.endsWith('.woff2') || url.endsWith('.ttf')) {
        return route.abort();
      }
      route.continue();
    });

    // Set user agent
    await page.setExtraHTTPHeaders({
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    });

    // Go to search page
    console.log('\n📍 Acessando página de busca...');
    await page.goto('https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    await page.waitForTimeout(3000);

    // Fill state filter
    if (config.estado) {
      console.log(`🗺️  Selecionando estado: ${config.estado}`);
      await page.selectOption('select[name="cmb_estado"]', config.estado);
      await page.waitForTimeout(2000);
    }

    // Fill city if provided
    if (config.cidade) {
      console.log(`🏙️  Selecionando cidade: ${config.cidade}`);
      await page.selectOption('select[name="cmb_cidade"]', config.cidade);
      await page.waitForTimeout(2000);
    }

    // Fill modalidade if provided
    if (config.modalidade) {
      console.log(`📋 Selecionando modalidade: ${config.modalidade}`);
      await page.selectOption('select[name="cmb_modalidade"]', config.modalidade);
      await page.waitForTimeout(2000);
    }

    // Submit search form - need to properly set hidden fields first
    console.log('🔍 Submetendo busca...');
    await page.evaluate((estado) => {
      // Set hidden fields to ensure the filter is applied
      const hdnEstado = document.querySelector('#hdn_estado') as HTMLInputElement;
      if (hdnEstado && estado) {
        hdnEstado.value = estado;
      }
      const hdnOrig = document.querySelector('#hdnorigem') as HTMLInputElement;
      if (hdnOrig) {
        hdnOrig.value = 'buscaimovel';
      }

      const form = document.querySelector('form') as HTMLFormElement;
      if (form) form.submit();
    }, config.estado);

    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(5000);

    console.log(`📄 Página de resultados carregada: ${page.url()}`);

    // Process pages
    let currentPage = 1;
    let allLotIds: string[] = [];

    while (currentPage <= config.maxPages) {
      console.log(`\n📖 Processando página ${currentPage}...`);

      // Get all lot IDs from current page
      const lotIds = await getLotIdsFromSearchPage(page);
      console.log(`  🔑 Encontrados ${lotIds.length} IDs de imóveis nesta página`);

      allLotIds.push(...lotIds);
      result.stats.totalFound += lotIds.length;

      // Process each lot on this page
      for (const lotId of lotIds) {
        console.log(`  🔍 Processando imóvel ${lotId}...`);

        const lotData = await scrapeLotDetail(page, lotId, config, imageHandler);
        if (lotData) {
          const saved = await saveLotToDb(lotData);
          if (saved) {
            result.stats.totalSaved++;
          } else {
            result.stats.totalErrors++;
            result.errors.push({
              step: 'save',
              message: `Falha ao salvar lote ${lotId}`,
              lotRef: lotId,
            });
          }
        } else {
          result.stats.totalErrors++;
          result.errors.push({
            step: 'scrape',
            message: `Falha ao extrair dados do lote ${lotId}`,
            lotRef: lotId,
          });
        }

        // Go back to search results page - preserve the search filters
        await page.evaluate((estado) => {
          const form = document.querySelector('#frm_detalhe') as HTMLFormElement;
          if (form) {
            // Set the hidden fields to preserve the search
            const hdnEstado = document.querySelector('#hdn_estado') as HTMLInputElement;
            if (hdnEstado && estado) {
              hdnEstado.value = estado;
            }
            const hdnOrig = document.querySelector('#hdnorigem') as HTMLInputElement;
            if (hdnOrig) {
              hdnOrig.value = 'buscaimovel';
            }
            form.action = 'busca-imovel.asp?hdnLocalidade=&hdnModalidade=Selecione&hdnValorSimulador=&hdnAceitaFGTS=&hdnAceitaFinanciamento=';
            form.submit();
          }
        }, config.estado);
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(config.delayMs);
      }

      // Go to next page
      if (currentPage < config.maxPages) {
        console.log(`  ➡️  Indo para página ${currentPage + 1}...`);
        const hasNext = await goToNextPage(page, currentPage);
        if (!hasNext) {
          console.log('  🏁 Não há mais páginas');
          break;
        }
        currentPage++;
      } else {
        break;
      }
    }

    // Remove duplicates from allLotIds
    const uniqueIds = [...new Set(allLotIds)];
    result.stats.totalFound = uniqueIds.length;

    result.success = result.stats.totalSaved > 0;

    console.log('\n✅ Scraping concluído!');
    console.log(`   Total de IDs únicos encontrados: ${uniqueIds.length}`);
    console.log(`   Lotes salvos/atualizados: ${result.stats.totalSaved}`);
    console.log(`   Erros: ${result.stats.totalErrors}`);

  } catch (error) {
    console.error('💥 Erro fatal no scraper:', error);
    result.success = false;
    result.errors.push({
      step: 'fatal',
      message: String(error),
    });
  } finally {
    if (context) {
      await context.close();
    }
    await db.$disconnect();
  }

  return result;
}