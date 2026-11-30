import "dotenv/config";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { chromium, Page, Browser } from "playwright";
import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

export interface FreitasLeiloesConfig {
  maxPages: number;
  delayMs: number;
  estado?: string;
  onlyActive?: boolean;
  categorias?: string[];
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

interface FreitasEvento {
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

interface FreitasLote {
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
  const match = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (match) {
    const [_, day, month, year] = match;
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

async function fetchEventos(page: Page, config: FreitasLeiloesConfig): Promise<FreitasEvento[]> {
  const eventos: FreitasEvento[] = [];
  let currentPage = 1;
  let hasMore = true;

  while (hasMore && currentPage <= config.maxPages) {
    console.log(`  📄 Buscando página ${currentPage} de eventos...`);

    try {
      // Freitas Leilões - tentar diferentes URLs possíveis
      const urls = [
        `https://www.freitasleiloes.com.br/leiloes?page=${currentPage}`,
        `https://freitasleiloes.com.br/leiloes?page=${currentPage}`,
        `https://www.freitasleiloes.com.br/agenda?page=${currentPage}`,
      ];

      let pageEventos: any[] = [];

      for (const url of urls) {
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
          await page.waitForTimeout(3000);

          pageEventos = await page.evaluate(() => {
            const eventosData: any[] = [];

            const selectors = [
              '.leilao-card', '.card-leilao', '.auction-card',
              '[data-leilao]', '.leilao-item', '.item-leilao',
              'article.leilao', '.leiloes-lista .item', '.leilao-box'
            ];

            for (const selector of selectors) {
              const cards = document.querySelectorAll(selector);
              if (cards.length > 0) {
                cards.forEach((card, idx) => {
                  const link = card.querySelector('a[href*="/leilao/"], a[href*="/leilao-"], a[href*="/lote/"]') as HTMLAnchorElement;
                  const imagem = card.querySelector('img') as HTMLImageElement;
                  const titulo = card.querySelector('h3, h2, .titulo, .title, .nome-leilao')?.textContent?.trim() || '';
                  const statusEl = card.querySelector('.status, .badge, .tag, .situacao')?.textContent?.trim() || '';
                  const dataEl = card.querySelector('[data-data], .data, .date, .data-leilao')?.textContent?.trim() || '';
                  const localEl = card.querySelector('[data-local], .local, .location, .cidade, .endereco')?.textContent?.trim() || '';

                  if (link?.href && titulo.length > 5) {
                    eventosData.push({
                      id: link.href.split('/').pop() || '',
                      titulo,
                      imageUrl: imagem?.src || '',
                      status: statusEl,
                      dataLeilao: dataEl,
                      cidade: '',
                      estado: '',
                      qtdLotes: 0,
                      codigo: '',
                      tipo: '',
                      comitente: '',
                      detalhesUrl: link.href,
                    });
                  }
                });
                if (eventosData.length > 0) break;
              }
            }

            // Fallback: links genéricos
            if (eventosData.length === 0) {
              const links = document.querySelectorAll('a[href*="/leilao/"], a[href*="/leilao-"]');
              links.forEach((link, idx) => {
                const href = (link as HTMLAnchorElement).href;
                const titulo = link.textContent?.trim() || link.getAttribute('title') || '';
                if (titulo.length > 5 && !eventosData.some(e => e.detalhesUrl === href)) {
                  eventosData.push({
                    id: href.split('/').pop() || '',
                    titulo,
                    imageUrl: '',
                    status: '',
                    dataLeilao: '',
                    cidade: '',
                    estado: '',
                    qtdLotes: 0,
                    codigo: '',
                    tipo: '',
                    comitente: '',
                    detalhesUrl: href,
                  });
                }
              });
            }

            return eventosData;
          });

          if (pageEventos.length > 0) break;
        } catch (e) {
          console.log(`    Tentativa falhou para ${url}: ${e}`);
        }
      }

      if (pageEventos.length === 0) {
        hasMore = false;
        break;
      }

      console.log(`    Encontrados ${pageEventos.length} eventos na página ${currentPage}`);
      eventos.push(...pageEventos);

      if (pageEventos.length < 10) {
        hasMore = false;
      }

      currentPage++;
      await new Promise(r => setTimeout(r, config.delayMs));
    } catch (error) {
      console.log(`    Erro na página ${currentPage}: ${error}`);
      break;
    }
  }

  return eventos;
}

async function fetchLotesDoEvento(page: Page, evento: FreitasEvento, config: FreitasLeiloesConfig): Promise<FreitasLote[]> {
  const lotes: FreitasLote[] = [];

  try {
    console.log(`    🔍 Acessando detalhes do evento: ${evento.titulo.substring(0, 60)}...`);
    await page.goto(evento.detalhesUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);

    const eventoInfo = await page.evaluate(() => {
      const info: any = { estado: '', cidade: '', endereco: '', bairro: '' };
      const bodyText = document.body.innerText || '';

      const ufMatch = bodyText.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
      if (ufMatch) info.estado = ufMatch[1];

      const cidadeMatch = bodyText.match(/(?:cidade|município)[\s:]*([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Ú][a-zà-ú]+)*)/i);
      if (cidadeMatch) info.cidade = cidadeMatch[1].trim();

      const enderecoMatch = bodyText.match(/(?:endereço|rua|av\.|avenida|praça)[\s:]*([^\n]{10,100})/i);
      if (enderecoMatch) info.endereco = enderecoMatch[1].trim();

      const bairroMatch = bodyText.match(/(?:bairro)[\s:]*([^\n]{3,50})/i);
      if (bairroMatch) info.bairro = bairroMatch[1].trim();

      return info;
    });

    const pageLotes = await page.evaluate(() => {
      const lotesData: any[] = [];

      const selectors = [
        '.lote-item', '.item-lote', '.card-lote', '.lote-card',
        '.produto-lote', '[data-lote]', '.lote-row',
        'table tbody tr', '.lista-lotes .item', '.lotes-container .lote',
        '.lote-box', '.item-lote-box'
      ];

      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
          elements.forEach((el, idx) => {
            const text = el.textContent?.trim() || '';
            if (text.length > 15) {
              const img = el.querySelector('img') as HTMLImageElement;
              const link = el.querySelector('a[href]') as HTMLAnchorElement;

              const dataAttrs: Record<string, string> = {};
              el.getAttributeNames().forEach(attr => {
                if (attr.startsWith('data-')) {
                  dataAttrs[attr] = el.getAttribute(attr) || '';
                }
              });

              lotesData.push({
                index: idx,
                html: el.outerHTML,
                text: text,
                imageUrl: img?.src || '',
                link: link?.href || '',
                dataAttrs,
              });
            }
          });
          if (lotesData.length > 0) break;
        }
      }

      if (lotesData.length === 0) {
        const bodyText = document.body.innerText || '';
        const lines = bodyText.split('\n').map(l => l.trim()).filter(l => l.length > 20);
        lines.forEach((line, idx) => {
          if (line.toLowerCase().includes('lote') || line.match(/^\d+[\.\-\s]/) || line.match(/^[A-Z]\d{1,3}[\s\-\.]/i)) {
            lotesData.push({ index: idx, html: '', text: line, imageUrl: '', link: '', dataAttrs: {} });
          }
        });
      }

      return lotesData;
    });

    console.log(`      Encontrados ${pageLotes.length} lotes potenciais`);

    for (const pl of pageLotes) {
      try {
        const categoria = categorizeItem(pl.text);
        if (config.categorias && config.categorias.length > 0 && !config.categorias.includes(categoria)) {
          continue;
        }

        let valorAvaliacao = 0;
        let valorMinimo = 0;
        let lanceAtual: number | undefined;

        if (pl.dataAttrs) {
          const dataAval = pl.dataAttrs['data-avaliacao'] || pl.dataAttrs['data-valor-avaliacao'] || pl.dataAttrs['data-price'];
          const dataMin = pl.dataAttrs['data-minimo'] || pl.dataAttrs['data-lance-minimo'] || pl.dataAttrs['data-min-price'];
          const dataAtual = pl.dataAttrs['data-atual'] || pl.dataAttrs['data-lance-atual'] || pl.dataAttrs['data-current-bid'];
          if (dataAval) valorAvaliacao = parseCurrency(dataAval);
          if (dataMin) valorMinimo = parseCurrency(dataMin);
          if (dataAtual) lanceAtual = parseCurrency(dataAtual);
        }

        const valorAvaliacaoMatch = pl.text.match(/(?:avalia[çc][ãa]o|valor de avalia[çc][ãa]o|valor\s*avalia)[\s:]*R?\$?\s*([\d.,]+)/i);
        const valorMinimoMatch = pl.text.match(/(?:lance m[íi]nimo|valor m[íi]nimo|pre[çc]o m[íi]nimo|lance\s*inicial)[\s:]*R?\$?\s*([\d.,]+)/i);
        const lanceAtualMatch = pl.text.match(/(?:lance atual|maior lance|lance\s*maior)[\s:]*R?\$?\s*([\d.,]+)/i);

        if (valorAvaliacao === 0 && valorAvaliacaoMatch) valorAvaliacao = parseCurrency(valorAvaliacaoMatch[1]);
        if (valorMinimo === 0 && valorMinimoMatch) valorMinimo = parseCurrency(valorMinimoMatch[1]);
        if (!lanceAtual && lanceAtualMatch) lanceAtual = parseCurrency(lanceAtualMatch[1]);

        if (valorMinimo === 0 && valorAvaliacao > 0) valorMinimo = Math.round(valorAvaliacao * 0.5);

        let estado = eventoInfo.estado;
        let cidade = eventoInfo.cidade;
        let bairro = eventoInfo.bairro;
        let endereco = eventoInfo.endereco;

        const ufMatch = pl.text.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
        if (ufMatch) estado = ufMatch[1];

        const cidadeMatch = pl.text.match(/(?:cidade|município)[\s:]*([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Ú][a-zà-ú]+)*)/i);
        if (cidadeMatch) cidade = cidadeMatch[1].trim();

        const bairroMatch = pl.text.match(/(?:bairro)[\s:]*([^\n]{3,50})/i);
        if (bairroMatch) bairro = bairroMatch[1].trim();

        const enderecoMatch = pl.text.match(/(?:endereço|rua|av\.|avenida|praça)[\s:]*([^\n]{10,100})/i);
        if (enderecoMatch) endereco = enderecoMatch[1].trim();

        const loteNumMatch = pl.text.match(/(?:lote|LOTE|Lote)[\s:]*([A-Z]?\d+)/i) || pl.text.match(/^([A-Z]?\d{1,4})[\s\-\.]/) || pl.text.match(/\b([A-Z]\d{1,3})\b/);
        const numeroLote = loteNumMatch ? loteNumMatch[1] : `L${pl.index + 1}`;

        const dataLeilao = evento.dataLeilao
          ? (parseDate(evento.dataLeilao, evento.horaLeilao) || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        let desconto: number | undefined;
        if (valorAvaliacao > 0 && valorMinimo > 0) {
          desconto = Math.round(((valorAvaliacao - valorMinimo) / valorAvaliacao) * 100);
        }

        let imagemUrl = pl.imageUrl;
        if (!imagemUrl && pl.html) {
          const imgMatch = pl.html.match(/<img[^>]+src=["']([^"']+)["']/i);
          if (imgMatch) imagemUrl = imgMatch[1];
        }

        let editalUrl = '';
        if (pl.link && pl.link.includes('lote')) editalUrl = pl.link;

        lotes.push({
          eventoId: evento.id,
          eventoTitulo: evento.titulo,
          loteId: `${evento.id}-${numeroLote}`,
          numeroLote,
          descricao: pl.text.substring(0, 3000),
          imagemUrl,
          valorAvaliacao,
          valorMinimo,
          lanceAtual,
          desconto,
          estado,
          cidade,
          bairro,
          endereco,
          modalidade: evento.tipo || 'online',
          dataLeilao,
          editalUrl,
          categoria,
          rawData: { ...pl, evento, eventoInfo }
        });
      } catch (e) {
        console.log(`      Erro ao processar lote: ${e}`);
      }
    }

  } catch (error) {
    console.log(`    Erro ao buscar lotes do evento: ${error}`);
  }

  return lotes;
}

async function saveLote(loteData: FreitasLote, imageHandler?: ImageHandler, page?: Page): Promise<boolean> {
  try {
    const sourceLotRef = `FREITAS-${loteData.eventoId}-${loteData.numeroLote}`;

    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: 'freitas_leiloes',
          source_lot_ref: sourceLotRef,
        }
      },
    });

    const assetType = mapCategoriaToAssetType(loteData.categoria);
    const appraisalValue = loteData.valorAvaliacao > 0 ? new Prisma.Decimal(loteData.valorAvaliacao) : null;
    const minimumBid = loteData.valorMinimo > 0 ? new Prisma.Decimal(loteData.valorMinimo) : null;
    const discountPct = loteData.desconto !== undefined ? new Prisma.Decimal(loteData.desconto) : null;

    const attrs: any = {
      sourceUrl: `https://www.freitasleiloes.com.br/leilao/${loteData.eventoId}`,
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
      const localPath = await imageHandler.processImage(loteData.imagemUrl, page);
      if (localPath) {
        processedImageUrl = localPath;
        allImages = [localPath];
        console.log(`  ✅ Imagem baixada e cacheada`);
      }
    }

    const lotData = {
      source: 'freitas_leiloes',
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
            source: 'freitas_leiloes',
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

export async function runFreitasLeiloesScraper(config: FreitasLeiloesConfig): Promise<ScraperResult> {
  const result: ScraperResult = {
    success: false,
    stats: { totalFound: 0, totalSaved: 0, totalErrors: 0 },
    errors: [],
  };

  let browser: Browser | null = null;

  try {
    console.log('🚀 Iniciando scraper Freitas Leilões...');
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

    console.log('\n🔐 Acessando site para estabelecer sessão...');
    await page.goto('https://www.freitasleiloes.com.br/leiloes', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);

    console.log('\n🔍 Buscando eventos...');
    const eventos = await fetchEventos(page, config);

    if (eventos.length === 0) {
      result.errors.push({ step: 'fetch_eventos', message: 'Nenhum evento encontrado' });
      return result;
    }

    console.log(`✅ Total de eventos encontrados: ${eventos.length}`);

    let totalLotes = 0;
    for (const evento of eventos) {
      try {
        const lotes = await fetchLotesDoEvento(page, evento, config);

        if (lotes.length === 0) {
          console.log(`    ⚠️ Nenhum lote encontrado para este evento`);
          continue;
        }

        console.log(`    📦 Processando ${lotes.length} lotes...`);

        for (const lote of lotes) {
          totalLotes++;
          result.stats.totalFound++;

          const saved = await saveLote(lote, imageHandler, page);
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

    console.log('\n✅ Scraping Freitas Leilões concluído!');
    console.log(`   Eventos processados: ${eventos.length}`);
    console.log(`   Total de lotes encontrados: ${totalLotes}`);
    console.log(`   Lotes salvos: ${result.stats.totalSaved}`);
    console.log(`   Erros: ${result.stats.totalErrors}`);

  } catch (error) {
    console.error('💥 Erro fatal no scraper Freitas Leilões:', error);
    result.success = false;
    result.errors.push({ step: 'fatal', message: String(error) });
  } finally {
    if (browser) await browser.close();
    await db.$disconnect();
  }

  return result;
}

export const defaultFreitasConfig: FreitasLeiloesConfig = {
  maxPages: 10,
  delayMs: 2000,
  onlyActive: true,
};