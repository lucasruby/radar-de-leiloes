// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { chromium, Page, Browser } from "playwright";
import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

export interface SodreSantoroConfig {
  maxPages: number;
  delayMs: number;
  estado?: string;
  onlyActive?: boolean;
  categorias?: string[]; // 'imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis', 'outros'
  maxEventos?: number; // Maximum number of events to process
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
    lotRef?: string;
  }>;
}

interface SodreEvento {
  id: string;
  titulo: string;
  imageUrl: string;
  status: string;
  dataLeilao?: string;
  horaLeilao?: string;
  qtdLotes: number;
  codigo: string;
  tipo: string;
  comitente: string;
  detalhesUrl: string;
  cidade?: string;
  estado?: string;
}

interface SodreLote {
  eventoId: string;
  eventoTitulo: string;
  loteId: string;
  numeroLote: string;
  descricao: string;
  imagemUrl?: string;
  valorAvaliacao: number;
  valorMinimo: number;
  lanceAtual?: number;
  desconto?: number;
  estado: string;
  cidade: string;
  bairro?: string;
  endereco?: string;
  modalidade: string;
  dataLeilao: Date;
  editalUrl?: string;
  categoria: string;
  rawData: any;
}

const CATEGORIA_KEYWORDS: Record<string, string[]> = {
  'imoveis': ['imóvel', 'imovel', 'casa', 'apartamento', 'terreno', 'prédio', 'predio', 'sala', 'galpão', 'galpao', 'fazenda', 'sítio', 'sitio', 'chácara', 'chacara', 'loteamento', 'condomínio', 'condominio', 'cobertura', 'flat', 'loja', 'ponto comercial', 'box', 'garagem', 'vaga', 'área', 'area', 'hectare', 'alqueire'],
  'veiculos': ['veículo', 'veiculo', 'carro', 'moto', 'caminhão', 'caminhao', 'ônibus', 'onibus', 'utilitário', 'utilitario', 'pickup', 'picape', 'suv', 'hatch', 'sedan', 'caminhonete', 'trator', 'empilhadeira', 'máquina', 'maquina', 'equipamento', 'implemento', 'reboque', 'semi-reboque', 'carreta', 'van', 'furgão', 'furgao'],
  'eletronicos': ['eletrônico', 'eletronico', 'celular', 'smartphone', 'iphone', 'notebook', 'laptop', 'tablet', 'tv', 'televisor', 'monitor', 'computador', 'pc', 'placa de vídeo', 'placa de video', 'gpu', 'processador', 'memória', 'memoria', 'hd', 'ssd', 'console', 'videogame', 'playstation', 'xbox', 'nintendo', 'drone', 'câmera', 'camera', 'headphone', 'fone', 'caixa de som', 'smartwatch', 'relógio inteligente', 'relogio inteligente'],
  'joias': ['joia', 'joias', 'relógio', 'relogio', 'rolex', 'omega', 'cartier', 'tag heuer', 'breitling', 'patek', 'audemars', 'vacheron', 'breguet', 'blancpain', 'glashutte', 'longines', 'tissot', 'ouro', 'prata', 'diamante', 'brilhante', 'esmeralda', 'rubi', 'safira', 'pérola', 'perola', 'colar', 'brinco', 'anel', 'pulseira', 'pingente', 'corrente', 'bracelete', 'kilate', 'quilate', 'ouro 18k', 'ouro 14k'],
  'moveis': ['móvel', 'movel', 'móveis', 'moveis', 'sofá', 'sofa', 'cama', 'colchão', 'colchao', 'guarda-roupa', 'guarda roupa', 'armário', 'armario', 'mesa', 'cadeira', 'rack', 'estante', 'cômoda', 'comoda', 'criado-mudo', 'criado mudo', 'poltrona', 'puff', 'tapete', 'cortina', 'lustre', 'abajur'],
};

function categorizeItem(description: string): string {
  const desc = description.toLowerCase();
  const priorityOrder = ['joias', 'eletronicos', 'veiculos', 'imoveis', 'moveis'];

  for (const category of priorityOrder) {
    const keywords = CATEGORIA_KEYWORDS[category];
    if (keywords) {
      for (const keyword of keywords) {
        if (desc.includes(keyword.toLowerCase())) {
          return category;
        }
      }
    }
  }

  for (const [category, keywords] of Object.entries(CATEGORIA_KEYWORDS)) {
    if (priorityOrder.includes(category)) continue;
    for (const keyword of keywords) {
      if (desc.includes(keyword.toLowerCase())) {
        return category;
      }
    }
  }
  return 'outros';
}

function mapCategoriaToAssetType(categoria: string): string {
  switch (categoria) {
    case 'imoveis': return 'property';
    case 'veiculos': return 'vehicle';
    case 'eletronicos': return 'electronics';
    case 'joias': return 'jewelry';
    case 'moveis': return 'furniture';
    default: return 'other';
  }
}

function parseCurrency(value: string): number {
  if (!value) return 0;
  const cleaned = value.replace(/[R$\s.]/g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function parseDate(dateStr: string, timeStr?: string): Date | null {
  if (!dateStr) return null;
  // Handle format "2026-12-03 09:30:00"
  const match = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [_, year, month, day] = match;
    const date = new Date(`${year}-${month}-${day}`);
    if (timeStr) {
      const timeMatch = timeStr.match(/(\d{2}):(\d{2})/);
      if (timeMatch) {
        date.setHours(parseInt(timeMatch[1]), parseInt(timeMatch[2]));
      }
    }
    return date;
  }
  // Handle format "DD/MM/YYYY"
  const match2 = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (match2) {
    const [_, day, month, year] = match2;
    const date = new Date(`${year}-${month}-${day}`);
    if (timeStr) {
      const timeMatch = timeStr.match(/(\d{2}):(\d{2})/);
      if (timeMatch) {
        date.setHours(parseInt(timeMatch[1]), parseInt(timeMatch[2]));
      }
    }
    return date;
  }
  return null;
}

// Elasticsearch query body for search-lots API - for fetching lots of a specific auction
const buildSearchBody = (auctionId: string, from: number, size: number) => ({
  indices: [
    'veiculos',
    'materiais',
    'imoveis',
    'sucatas',
    'luxos',
    'judiciais-veiculos',
    'judiciais-imoveis',
    'judiciais-materiais',
  ],
  query: {
    bool: {
      filter: [
        {
          bool: {
            should: [
              { bool: { must: [{ term: { auction_status: "online" } }] } },
              { bool: { must: [{ term: { auction_status: "aberto" } }], must_not: [{ terms: { lot_status_id: [5, 7] } }] } },
              { bool: { must: [{ term: { auction_status: "encerrado" } }, { terms: { lot_status_id: [6] } }] } },
            ],
            minimum_should_match: 1,
          },
        },
        { bool: { should: [{ bool: { must_not: { term: { lot_status_id: 6 } } } }, { bool: { must: [{ term: { lot_status_id: 6 } }, { term: { segment_id: 1 } }] } }], minimum_should_match: 1 } },
        { bool: { should: [{ bool: { must_not: { term: { lot_test: true } } } }], minimum_should_match: 1 } },
        { terms: { auction_id: [parseInt(auctionId, 10)] } },
      ],
    },
  },
  from,
  size,
  sort: [{ lot_status_id_order: { order: "asc" } }, { lot_number: { order: "asc" } }],
});

// Query for fetching active auctions (events)
const buildEventsQuery = () => ({
  indices: [
    'veiculos',
    'materiais',
    'imoveis',
    'sucatas',
    'luxos',
    'judiciais-veiculos',
    'judiciais-imoveis',
    'judiciais-materiais',
  ],
  query: {
    bool: {
      filter: [
        { terms: { auction_status: ["online", "aberto"] } },
        { bool: { should: [{ bool: { must_not: { term: { lot_test: true } } } }], minimum_should_match: 1 } },
      ],
    },
  },
  size: 50, // Limit to 50 events
  sort: [{ lot_status_id_order: { order: "asc" } }],
});

async function fetchEventosFromAPI(page: Page): Promise<SodreEvento[]> {
  const eventos: SodreEvento[] = [];

  // First, visit the leiloes page to establish session/cookies
  console.log('  📄 Acessando página de leilões para estabelecer sessão...');
  await page.goto('https://www.sodresantoro.com.br/leiloes', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // Now fetch active auctions via API using the established session
  try {
    const response = await page.evaluate(async (body) => {
      const res = await fetch('https://www.sodresantoro.com.br/api/search-lots', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(body),
      });
      return await res.json();
    }, buildEventsQuery());

    if (response.results) {
      for (const lot of response.results) {
        // Group by auction_id
        const auctionId = String(lot.auction_id);
        const existing = eventos.find(e => e.id === auctionId);
        if (!existing) {
          eventos.push({
            id: auctionId,
            titulo: lot.auction_name || `Leilão ${auctionId}`,
            imageUrl: '',
            status: lot.auction_status || '',
            dataLeilao: lot.auction_date_init || '',
            horaLeilao: '',
            qtdLotes: 0,
            codigo: '',
            tipo: 'online',
            comitente: lot.client_name || '',
            detalhesUrl: `https://www.sodresantoro.com.br/leilao/${auctionId}`,
            cidade: '',
            estado: '',
          });
        }
      }
    }
  } catch (e) {
    console.log(`  ⚠️  Error fetching auctions list: ${e}`);
  }

  return eventos;
}

async function fetchLotesFromAPI(page: Page, evento: SodreEvento, config: SodreSantoroConfig): Promise<SodreLote[]> {
  const lotes: SodreLote[] = [];

  // Visit the event page first to establish proper referrer
  console.log(`    🔍 Acessando página do evento: ${evento.titulo.substring(0, 60)}...`);
  await page.goto(evento.detalhesUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);

  let from = 0;
  const size = 48;
  let hasMore = true;

  while (hasMore && lotes.length < (config.maxPages * size)) {
    try {
      const searchBody = buildSearchBody(evento.id, from, size);

      const data = await page.evaluate(async (body) => {
        const res = await fetch('https://www.sodresantoro.com.br/api/search-lots', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(body),
        });
        return await res.json();
      }, searchBody);

      if (data.results && data.results.length > 0) {
        console.log(`    📦 API returned ${data.results.length} lots (total: ${data.total})`);

        for (const lot of data.results) {
          const categoria = categorizeItem(lot.lot_description || lot.lot_title || '');

          if (config.categorias && config.categorias.length > 0 && !config.categorias.includes(categoria)) {
            continue;
          }

          // Parse values
          const valorAvaliacao = lot.bid_initial ? parseFloat(lot.bid_initial) : 0;
          const valorMinimo = lot.bid_initial ? parseFloat(lot.bid_initial) : 0;
          const lanceAtual = lot.bid_actual ? parseFloat(lot.bid_actual) : undefined;

          let desconto: number | undefined;
          if (valorAvaliacao > 0 && valorMinimo > 0) {
            desconto = Math.round(((valorAvaliacao - valorMinimo) / valorAvaliacao) * 100);
          }

          // Image URL - use first picture from lot_pictures array
          let imagemUrl = '';
          if (lot.lot_pictures && Array.isArray(lot.lot_pictures) && lot.lot_pictures.length > 0) {
            imagemUrl = lot.lot_pictures[0];
          }

          // Build description
          const descParts = [];
          if (lot.lot_description) descParts.push(lot.lot_description);
          if (lot.lot_title) descParts.push(lot.lot_title);
          if (lot.lot_brand) descParts.push(`Marca: ${lot.lot_brand}`);
          if (lot.lot_model) descParts.push(`Modelo: ${lot.lot_model}`);
          if (lot.lot_year_model) descParts.push(`Ano: ${lot.lot_year_model}`);
          if (lot.lot_km) descParts.push(`KM: ${lot.lot_km}`);
          if (lot.lot_fuel) descParts.push(`Combustível: ${lot.lot_fuel}`);
          if (lot.lot_transmission) descParts.push(`Transmissão: ${lot.lot_transmission}`);
          if (lot.lot_optionals && Array.isArray(lot.lot_optionals) && lot.lot_optionals.length > 0) descParts.push(`Opcionais: ${lot.lot_optionals.join(', ')}`);
          if (lot.lot_location) descParts.push(`Local: ${lot.lot_location}`);
          if (lot.lot_origin) descParts.push(`Origem: ${lot.lot_origin}`);
          if (lot.lot_category) descParts.push(`Categoria: ${lot.lot_category}`);
          if (lot.lot_sinister !== undefined && lot.lot_sinister !== null) descParts.push(`Sinistro: ${lot.lot_sinister}`);
          if (lot.lot_financeable !== undefined && lot.lot_financeable !== null) descParts.push(`Financiável: ${lot.lot_financeable}`);

          const descricao = descParts.join(' | ') || `Lote ${lot.lot_number} do leilão ${evento.titulo}`;

          const dataLeilao = evento.dataLeilao ? parseDate(evento.dataLeilao, evento.horaLeilao) :
                            lot.auction_date_init ? new Date(lot.auction_date_init) :
                            new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

          // Extract state/city from location
          let estado = '';
          let cidade = '';
          if (lot.lot_location) {
            const locMatch = lot.lot_location.match(/^([^,]+),\s*([^/]+)\/?/);
            if (locMatch) {
              cidade = locMatch[1].trim();
              estado = locMatch[2].trim().toUpperCase();
            } else {
              // Try to extract UF
              const ufMatch = lot.lot_location.match(/\b([A-Z]{2})\b/);
              if (ufMatch) estado = ufMatch[1];
            }
          }

          lotes.push({
            eventoId: evento.id,
            eventoTitulo: evento.titulo,
            loteId: `${evento.id}-${lot.lot_number}`,
            numeroLote: String(lot.lot_number),
            descricao: descricao.substring(0, 3000),
            imagemUrl,
            valorAvaliacao,
            valorMinimo,
            lanceAtual,
            desconto,
            estado,
            cidade,
            bairro: '',
            endereco: lot.lot_location_address || lot.lot_location || '',
            modalidade: 'online',
            dataLeilao,
            editalUrl: `https://www.sodresantoro.com.br/leilao/${evento.id}/lote/${lot.lot_number}`,
            categoria,
            rawData: { lot, evento },
          });
        }

        if (data.results.length < size) {
          hasMore = false;
        } else {
          from += size;
        }
      } else {
        hasMore = false;
      }

      await new Promise(r => setTimeout(r, config.delayMs));
    } catch (e) {
      console.log(`    ⚠️  Error fetching lots: ${e}`);
      hasMore = false;
    }
  }

  return lotes;
}

async function saveLote(loteData: SodreLote, imageHandler?: ImageHandler): Promise<boolean> {
  try {
    const sourceLotRef = `SODRE-${loteData.eventoId}-${loteData.numeroLote}`;

    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: 'sodre_santoro',
          source_lot_ref: sourceLotRef,
        }
      },
    });

    const assetType = mapCategoriaToAssetType(loteData.categoria);
    const appraisalValue = loteData.valorAvaliacao > 0 ? new Prisma.Decimal(loteData.valorAvaliacao) : null;
    const minimumBid = loteData.valorMinimo > 0 ? new Prisma.Decimal(loteData.valorMinimo) : null;
    const discountPct = loteData.desconto !== undefined ? new Prisma.Decimal(loteData.desconto) : null;

    const attrs: any = {
      sourceUrl: `https://www.sodresantoro.com.br/leilao/${loteData.eventoId}`,
      eventoId: loteData.eventoId,
      eventoTitulo: loteData.eventoTitulo,
      numeroLote: loteData.numeroLote,
      categoriaOriginal: loteData.categoria,
      rawData: loteData.rawData,
    };

    // Process image with ImageHandler if provided
    let processedImageUrl = loteData.imagemUrl || null;
    let allImages: string[] = [];
    if (imageHandler && loteData.imagemUrl) {
      console.log(`  🖼️  Processando imagem...`);
      const localPath = await imageHandler.processImage(loteData.imagemUrl);
      if (localPath) {
        processedImageUrl = localPath;
        allImages = [localPath];
        console.log(`  ✅ Imagem baixada e cacheada`);
      }
    }

    const lotData = {
      source: 'sodre_santoro',
      source_lot_ref: sourceLotRef,
      asset_type: assetType,
      title: `${loteData.eventoTitulo} - Lote ${loteData.numeroLote}`,
      description: loteData.descricao,
      state: loteData.estado,
      city: loteData.cidade,
      neighborhood: loteData.bairro,
      address: loteData.endereco,
      appraisal_value: appraisalValue,
      minimum_bid: minimumBid,
      discount_pct: discountPct,
      auction_date: loteData.dataLeilao,
      auction_modality: loteData.modalidade,
      image_url: processedImageUrl,
      attributes: { ...attrs, allImages },
      raw_payload: loteData.rawData,
    };

    if (existing) {
      await db.lot.update({
        where: {
          source_source_lot_ref: {
            source: 'sodre_santoro',
            source_lot_ref: sourceLotRef,
          }
        },
        data: {
          title: lotData.title,
          description: lotData.description,
          asset_type: lotData.asset_type,
          state: lotData.state,
          city: lotData.city,
          appraisal_value: lotData.appraisal_value,
          minimum_bid: lotData.minimum_bid,
          discount_pct: lotData.discount_pct,
          auction_date: lotData.auction_date,
          auction_modality: lotData.auction_modality,
          image_url: lotData.image_url,
          attributes: lotData.attributes,
          updated_at: new Date(),
        },
      });
      console.log(`  🔄 Atualizado: ${sourceLotRef} - ${lotData.title.substring(0, 60)}`);
    } else {
      await db.lot.create({ data: lotData });
      console.log(`  ✅ Salvo: ${sourceLotRef} - ${lotData.title.substring(0, 60)}`);
    }
    return true;
  } catch (error) {
    console.error(`Erro ao salvar lote:`, error);
    return false;
  }
}

export async function runSodreSantoroScraper(config: SodreSantoroConfig): Promise<ScraperResult> {
  const result: ScraperResult = {
    success: false,
    stats: { totalFound: 0, totalSaved: 0, totalErrors: 0 },
    errors: [],
  };

  let browser: Browser | null = null;

  try {
    console.log('🚀 Iniciando scraper Sodré Santoro (API mode)...');
    console.log(`📄 Máximo de páginas: ${config.maxPages}`);
    if (config.estado) console.log(`🗺️  Estado: ${config.estado}`);
    if (config.categorias) console.log(`📦 Categorias: ${config.categorias.join(', ')}`);

    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-blink-features=AutomationControlled'],
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1920, height: 1080 },
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
    });

    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      (window as any).chrome = { runtime: {} };
    });

    const page = await context.newPage();

    // Initialize ImageHandler for downloading and caching images
    const imageHandler = new ImageHandler({
      cacheDir: '.cache/images',
      maxSizeBytes: 10 * 1024 * 1024,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      parallelDownloads: 3,
      timeoutMs: 15000,
      optimize: { maxWidth: 1920, maxHeight: 1080, quality: 80, format: 'webp' },
    });

    console.log('\n🔍 Buscando eventos ativos via API...');
    const eventos = await fetchEventosFromAPI(page);

    if (eventos.length === 0) {
      result.errors.push({ step: 'fetch_eventos', message: 'Nenhum evento encontrado via API' });
      return result;
    }

    // Limit number of events to process
    const maxEventos = config.maxEventos || 10;
    const eventosToProcess = eventos.slice(0, maxEventos);
    console.log(`✅ Total de eventos encontrados: ${eventos.length}, processando: ${eventosToProcess.length}`);

    let totalLotes = 0;
    for (const evento of eventosToProcess) {
      try {
        console.log(`\n📋 Processando evento: ${evento.titulo.substring(0, 80)} (ID: ${evento.id})`);

        const lotes = await fetchLotesFromAPI(page, evento, config);

        if (lotes.length === 0) {
          console.log(`    ⚠️ Nenhum lote encontrado para este evento`);
          continue;
        }

        console.log(`    📦 Processando ${lotes.length} lotes...`);

        for (const lote of lotes) {
          totalLotes++;
          result.stats.totalFound++;

          const saved = await saveLote(lote, imageHandler);
          if (saved) {
            result.stats.totalSaved++;
          } else {
            result.stats.totalErrors++;
            result.errors.push({
              step: 'save',
              message: `Falha ao salvar lote ${lote.numeroLote} do evento ${evento.id}`,
              lotRef: lote.loteId,
            });
          }
        }

      } catch (error) {
        result.stats.totalErrors++;
        result.errors.push({
          step: 'process_evento',
          message: `Erro ao processar evento ${evento.id}: ${error}`,
          lotRef: evento.id,
        });
      }

      await new Promise(r => setTimeout(r, config.delayMs));
    }

    result.success = result.stats.totalSaved > 0;

    console.log('\n✅ Scraping Sodré Santoro (API) concluído!');
    console.log(`   Eventos processados: ${eventos.length}`);
    console.log(`   Total de lotes encontrados: ${totalLotes}`);
    console.log(`   Lotes salvos: ${result.stats.totalSaved}`);
    console.log(`   Erros: ${result.stats.totalErrors}`);

  } catch (error) {
    console.error('💥 Erro fatal no scraper Sodré Santoro:', error);
    result.success = false;
    result.errors.push({ step: 'fatal', message: String(error) });
  } finally {
    if (browser) await browser.close();
    await db.$disconnect();
  }

  return result;
}

export const defaultSodreConfig: SodreSantoroConfig = {
  maxPages: 10,
  delayMs: 1000,
  onlyActive: true,
  maxEventos: 10,
};