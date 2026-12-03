import "dotenv/config";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { chromium, Page, Browser } from "playwright";
import { calculateOpportunityScore } from "@/lib/utils/scoring";
import { calculateViability, DEFAULT_COSTS } from "@/lib/utils/viability";
import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

export interface VipLeiloesConfig {
  maxPages: number;
  delayMs: number;
  estado?: string;
  onlyActive?: boolean;
  categorias?: string[]; // 'imoveis', 'veiculos', 'eletronicos', 'joias', 'moveis', 'outros'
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

interface VipEvento {
  id: string;
  titulo: string;
  imageUrl: string;
  status: string;
  dataPrimeiroLeilao?: string;
  dataSegundoLeilao?: string;
  horaLeilao?: string;
  qtdLotes: number;
  codigo: string;
  tipo: string; // 'Extrajudicial', 'Judicial', 'Venda Direta', etc.
  qtdLeiloes: number;
  comitente: string;
  comitenteLogo?: string;
  detalhesUrl: string;
  segmento?: string;
}

interface VipLote {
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
  'imoveis': ['imóvel', 'imovel', 'casa', 'apartamento', 'terreno', 'prédio', 'predio', 'sala', 'galpão', 'galpao', 'fazenda', 'sítio', 'sitio', 'chácara', 'chacara', 'loteamento', 'condomínio', 'condominio', 'cobertura', 'flat', 'loja', 'ponto comercial', 'box', 'garagem', 'vaga', 'imóvel comercial', 'imovel comercial', 'prédio comercial', 'predio comercial', 'área', 'area', 'hectare', 'alqueire'],
  'veiculos': ['veículo', 'veiculo', 'carro', 'moto', 'caminhão', 'caminhao', 'ônibus', 'onibus', 'utilitário', 'utilitario', 'pickup', 'picape', 'suv', 'hatch', 'sedan', 'caminhonete', 'trator', 'empilhadeira', 'máquina', 'maquina', 'equipamento', 'implemento', 'reboque', 'semi-reboque', 'carreta', 'van', 'furgão', 'furgao', 'micro-ônibus', 'microonibus', 'jet ski', 'lancha', 'barco', 'iates', 'iate', 'motocicleta', 'bicicleta elétrica', 'bicicleta eletrica', 'patinete', 'quadriciclo', 'utv', 'atv'],
  'eletronicos': ['eletrônico', 'eletronico', 'celular', 'smartphone', 'iphone', 'notebook', 'laptop', 'tablet', 'tv', 'televisor', 'monitor', 'computador', 'pc', 'placa de vídeo', 'placa de video', 'gpu', 'processador', 'memória', 'memoria', 'hd', 'ssd', 'console', 'videogame', 'playstation', 'xbox', 'nintendo', 'drone', 'câmera', 'camera', 'headphone', 'fone', 'caixa de som', 'smartwatch', 'relógio inteligente', 'relogio inteligente', 'fone de ouvido', 'mouse', 'teclado', 'impressora', 'scanner', 'projetor', 'router', 'modem', 'switch', 'servidor', 'workstation', 'macbook', 'ipad', 'apple watch', 'airpods', 'galaxy watch', 'galaxy buds', 'kindle', 'echo', 'alexa', 'google home'],
  'joias': ['joia', 'joias', 'relógio', 'relogio', 'rolex', 'omega', 'cartier', 'tag heuer', 'breitling', 'patek', 'audemars', 'vacheron', 'breguet', 'blancpain', 'glashutte', 'longines', 'tissot', 'ouro', 'prata', 'diamante', 'brilhante', 'esmeralda', 'rubi', 'safira', 'pérola', 'perola', 'colar', 'brinco', 'anel', 'pulseira', 'pingente', 'corrente', 'bracelete', 'kilate', 'quilate', 'ouro 18k', 'ouro 14k', 'ouro 24k', 'prata 925', 'prata 950', 'aliança', 'alianca', 'solitaire', 'solitário', 'solitario', 'gargantilha', 'tornozeleira', 'piercing', 'broche', 'abotoadura', 'cufflinks'],
  'moveis': ['móvel', 'movel', 'móveis', 'moveis', 'sofá', 'sofa', 'cama', 'colchão', 'colchao', 'guarda-roupa', 'guarda roupa', 'armário', 'armario', 'mesa', 'cadeira', 'rack', 'estante', 'cômoda', 'comoda', 'criado-mudo', 'criado mudo', 'poltrona', 'puff', 'tapete', 'cortina', 'lustre', 'abajur', 'espelho', 'quadro', 'vaso', 'decoração', 'decoracao', 'almofada', 'edredom', 'jogo de cama', 'toalha', 'cortina', 'persiana', 'cozinha', 'fogão', 'fogao', 'geladeira', 'freezer', 'microondas', 'lava-louças', 'lava loucas', 'máquina de lavar', 'maquina de lavar', 'secadora', 'ar condicionado', 'ar-condicionado', 'ventilador', 'aquecedor'],
  'esportes': ['haltere', 'halteres', 'anilha', 'anilhas', 'barra', 'barras', 'peso', 'pesos', 'academia', 'musculação', 'musculacao', 'crossfit', 'esteira', 'bicicleta ergométrica', 'bicicleta ergometrica', 'elíptico', 'eliptico', 'remador', 'aparelho de ginástica', 'aparelho de ginastica', 'kettlebell', 'medicine ball', 'bosu', 'step', 'colchonete', 'luva de boxe', 'saco de pancada', 'ringue', 'tatame', 'kimono', 'jiu jitsu', 'jiu-jitsu', 'judô', 'judo', 'karatê', 'karate', 'muay thai', 'boxe', 'mma', 'futebol', 'bola', 'chuteira', 'tenis', 'tênis', 'raquete', 'skate', 'patins', 'patinete', 'surf', 'prancha', 'stand up', 'sup', 'caiaque', 'remo', 'natação', 'natacao', 'oculos de natação', 'oculos de natacao', 'touca', 'nadadeira', 'snorkel', 'mergulho', 'cilindro', 'regulador', 'colete', 'bcd'],
  'relogios': ['relógio', 'relogio', 'rolex', 'omega', 'cartier', 'tag heuer', 'breitling', 'patek', 'audemars', 'vacheron', 'breguet', 'blancpain', 'glashutte', 'longines', 'tissot', 'seiko', 'citizen', 'casio', 'g-shock', 'gshock', 'smartwatch', 'apple watch', 'galaxy watch', 'garmin', 'suunto', 'polar', 'fossil', 'michael kors', 'armani', 'hugo boss', 'diesel', 'tommy hilfiger', 'calvin klein', 'movado', 'bulova', 'hamilton', 'tudor', 'zenith', 'jaeger', 'lecoultre', 'iwc', 'panerai', 'hublot', 'richard mille', 'audemars piguet', 'patek philippe', 'vacheron constantin', 'breguet', 'blancpain', 'glashutte original', 'a. lange', 'lange sohne', 'f.p. journe', 'philippe dufour', 'independent watchmaker', 'relojoaria', 'relogio de pulso', 'relogio de bolso', 'cronografo', 'cronógrafo', 'automatico', 'automático', 'mecânico', 'mecanico', 'quartzo', 'solar', 'kinetic', 'spring drive', 'tourbillon', 'perpétuo', 'perpetuo', 'fases da lua', 'calendário', 'calendario', 'gmt', 'dual time', 'world time', 'alarm', 'alarme', 'repetição', 'repeticao', 'minute repeater', 'sonnerie', 'grande sonnerie', 'petite sonnerie'],
};

function categorizeItem(description: string): string {
  const desc = description.toLowerCase();

  // Prioridade: categorias mais específicas primeiro
  const priorityOrder = ['relogios', 'joias', 'eletronicos', 'veiculos', 'imoveis', 'esportes', 'moveis'];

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

  // Verificar categorias restantes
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

function parseCurrency(value: string): number {
  if (!value) return 0;
  const cleaned = value.replace(/[R$\s.]/g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function parseDate(dateStr: string, timeStr?: string): Date | null {
  if (!dateStr) return null;
  // Formato: DD/MM/YYYY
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

function mapVipCategoriaToAssetType(categoria: string): string {
  switch (categoria) {
    case 'imoveis': return 'property';
    case 'veiculos': return 'vehicle';
    case 'eletronicos': return 'electronics';
    case 'joias': return 'jewelry';
    case 'relogios': return 'watches';
    case 'moveis': return 'furniture';
    case 'esportes': return 'sports';
    default: return 'other';
  }
}

async function fetchEventos(page: Page, config: VipLeiloesConfig): Promise<VipEvento[]> {
  const eventos: VipEvento[] = [];
  let currentPage = 1;
  let hasMore = true;

  while (hasMore && currentPage <= config.maxPages) {
    console.log(`  📄 Buscando página ${currentPage} de eventos...`);

    const formData = new URLSearchParams({
      'Filtro.LocalEstadoId': config.estado || '',
      'Filtro.LocalCidade': '',
      'Filtro.ComitenteId': '',
      'Filtro.Segmento': '',
      'Filtro.EventoCodigo': '',
      'Filtro.CurrentPage': currentPage.toString()
    });

    const html = await page.evaluate(async (formDataStr) => {
      const response = await fetch('https://www.leilaovip.com.br/agenda?handler=pesquisarEventos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Requested-With': 'XMLHttpRequest',
          'Accept': 'application/json, text/javascript, */*; q=0.01'
        },
        body: formDataStr,
        credentials: 'include'
      });
      return await response.text();
    }, formData.toString());

    // Parse HTML para extrair eventos
    const pageEventos = await page.evaluate((html) => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const cards = doc.querySelectorAll('.card-evento');

      return Array.from(cards).map(card => {
        const link = card.querySelector('a[href*="/evento/detalhes/"]') as HTMLAnchorElement;
        const imagem = card.querySelector('.ratio img') as HTMLImageElement;
        const titulo = card.querySelector('.anc-title h1')?.textContent?.trim() || '';
        const statusEl = card.querySelector('.situacao')?.textContent?.trim() || '';
        const codigoEl = card.querySelector('.anc-cod')?.textContent?.trim() || '';
        const loteEl = card.querySelector('.anc-lote')?.textContent?.trim() || '';
        const tipoEl = card.querySelector('.anc-left-txt p')?.textContent?.trim() || '';
        const comitenteImg = card.querySelector('.anc-right-ft img') as HTMLImageElement;

        // Datas dos leilões
        const leiloes = card.querySelectorAll('.anc-vrs');
        let dataPrimeiro = '';
        let dataSegundo = '';
        let horaLeilao = '';

        leiloes.forEach((leilao, idx) => {
          const dateEl = leilao.querySelector('.anc-date');
          const hourEl = leilao.querySelector('.anc-hour');
          const labelEl = leilao.querySelector('.anc-lel');

          if (dateEl) {
            const dateText = dateEl.textContent?.trim() || '';
            if (idx === 0) dataPrimeiro = dateText;
            else dataSegundo = dateText;
          }
          if (hourEl) horaLeilao = hourEl.textContent?.trim() || '';
        });

        // Qtd lotes
        const qtdLotesMatch = loteEl.match(/(\d+)/);
        const qtdLotes = qtdLotesMatch ? parseInt(qtdLotesMatch[1]) : 0;

        return {
          id: link?.href?.split('/').pop() || '',
          titulo,
          imageUrl: imagem?.src || '',
          status: statusEl,
          dataPrimeiroLeilao: dataPrimeiro,
          dataSegundoLeilao: dataSegundo,
          horaLeilao,
          qtdLotes,
          qtdLeiloes: 1,
          codigo: codigoEl.replace('Cód. ', '').trim(),
          tipo: tipoEl,
          comitente: comitenteImg?.alt || '',
          comitenteLogo: comitenteImg?.src || '',
          detalhesUrl: link?.href || '',
          segmento: ''
        };
      });
    }, html);

    if (pageEventos.length === 0) {
      hasMore = false;
      break;
    }

    console.log(`    Encontrados ${pageEventos.length} eventos na página ${currentPage}`);
    eventos.push(...pageEventos);

    if (pageEventos.length < 12) { // Assumindo 12 cards por página (grid 4xl)
      hasMore = false;
    }

    currentPage++;
    await new Promise(r => setTimeout(r, config.delayMs));
  }

  return eventos;
}

async function fetchLotesDoEvento(page: Page, evento: VipEvento, config: VipLeiloesConfig): Promise<VipLote[]> {
  const lotes: VipLote[] = [];

  try {
    console.log(`    🔍 Acessando detalhes do evento: ${evento.titulo.substring(0, 60)}...`);
    await page.goto(evento.detalhesUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(5000);

    // Verificar se tem Cloudflare
    const content = await page.content();
    if (content.includes('challenge') || content.includes('Cloudflare')) {
      console.log(`      ⚠️ Cloudflare detectado, aguardando...`);
      await page.waitForTimeout(20000);
    }

    // Primeiro, extrair informações gerais do evento (localização, etc.)
    const eventoInfo = await page.evaluate(() => {
      const info: any = {
        estado: '',
        cidade: '',
        endereco: '',
        bairro: '',
        cep: '',
      };

      // Procurar informações de localização na página
      const bodyText = document.body.innerText || '';

      // Padrões para localização
      const ufMatch = bodyText.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
      if (ufMatch) info.estado = ufMatch[1];

      // Cidade - procurar por padrões como "Cidade: São Paulo" ou "São Paulo/SP"
      const cidadeMatch = bodyText.match(/(?:cidade|município)[\s:]*([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Ú][a-zà-ú]+)*)/i);
      if (cidadeMatch) info.cidade = cidadeMatch[1].trim();

      // Endereço
      const enderecoMatch = bodyText.match(/(?:endereço|rua|av\.|avenida|praça)[\s:]*([^\n]{10,100})/i);
      if (enderecoMatch) info.endereco = enderecoMatch[1].trim();

      // Bairro
      const bairroMatch = bodyText.match(/(?:bairro)[\s:]*([^\n]{3,50})/i);
      if (bairroMatch) info.bairro = bairroMatch[1].trim();

      // CEP
      const cepMatch = bodyText.match(/\b\d{5}-?\d{3}\b/);
      if (cepMatch) info.cep = cepMatch[0];

      return info;
    });

    console.log(`      📍 Localização do evento: ${eventoInfo.cidade || 'N/A'}/${eventoInfo.estado || 'N/A'}`);

    // Agora buscar os lotes - tentar múltiplas estratégias
    const pageLotes = await page.evaluate(() => {
      const lotesData: any[] = [];

      // Estratégia 1: Procurar por elementos com classe/lote/data-lote
      const selectors = [
        '.card-anuncio', '.ev-item', '.card-anuncio.card', '.anuncio-item',
        '.lote-item', '.item-lote', '.card-lote', '.lote-card',
        '.produto-lote', '[data-lote]', '[data-id*="lote"]',
        '.lot-item', '.auction-lot', '.item-leilao',
        'table tbody tr', '.row-lote', '.lote-row',
        '.lista-lotes .item', '.lotes-container .lote',
        '.anc-lote'
      ];

      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
          elements.forEach((el, idx) => {
            const text = el.textContent?.trim() || '';
            if (text.length > 10) {
              const img = el.querySelector('img') as HTMLImageElement;
              const link = el.querySelector('a[href]') as HTMLAnchorElement;

              // Tentar extrair dados estruturados se houver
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
          if (lotesData.length > 0) {
            console.log(`        Encontrados ${lotesData.length} lotes com seletor: ${selector}`);
            break;
          }
        }
      }

      // Estratégia 2: Procurar por JSON-LD ou dados estruturados
      if (lotesData.length === 0) {
        const scripts = document.querySelectorAll('script[type="application/ld+json"]');
        scripts.forEach(script => {
          try {
            const data = JSON.parse(script.textContent || '{}');
            // Verificar se é um evento ou lista de ofertas
            if (data['@type'] === 'Event' && data.offers) {
              if (Array.isArray(data.offers)) {
                data.offers.forEach((offer: any, idx: number) => {
                  lotesData.push({
                    index: idx,
                    html: '',
                    text: offer.description || offer.name || '',
                    imageUrl: offer.image || '',
                    link: offer.url || '',
                    structuredData: offer,
                  });
                });
              }
            }
          } catch (e) {}
        });
      }

      // Estratégia 3: Procurar por tabela de lotes
      if (lotesData.length === 0) {
        const tables = document.querySelectorAll('table');
        tables.forEach(table => {
          const rows = table.querySelectorAll('tbody tr, tr');
          rows.forEach((row, idx) => {
            const cells = row.querySelectorAll('td, th');
            if (cells.length >= 2) {
              const cellTexts = Array.from(cells).map(c => c.textContent?.trim() || '');
              const fullText = cellTexts.join(' | ');
              if (fullText.length > 15 && (fullText.toLowerCase().includes('lote') || fullText.match(/\d+/))) {
                lotesData.push({
                  index: idx,
                  html: row.outerHTML,
                  text: fullText,
                  imageUrl: '',
                  link: '',
                  cells: cellTexts,
                });
              }
            }
          });
        });
      }

      // Estratégia 4: Parsear todo o texto da página procurando por padrões de lote
      if (lotesData.length === 0) {
        const bodyText = document.body.innerText || '';
        const lines = bodyText.split('\n').map(l => l.trim()).filter(l => l.length > 20);

        lines.forEach((line, idx) => {
          const lower = line.toLowerCase();
          // Padrões que indicam um lote
          if (
            lower.includes('lote') ||
            lower.includes('avalia') ||
            lower.includes('lance mín') ||
            lower.match(/^\d{1,4}[\s\-\.]/) ||
            lower.match(/^[a-z]\d{1,3}[\s\-\.]/i) // L1, L23, etc
          ) {
            lotesData.push({
              index: idx,
              html: '',
              text: line,
              imageUrl: '',
              link: '',
            });
          }
        });
      }

      return lotesData;
    });

    console.log(`      Encontrados ${pageLotes.length} lotes potenciais`);

    // Processar cada lote encontrado
    for (const pl of pageLotes) {
      try {
        const categoria = categorizeItem(pl.text);

        // Filtrar por categorias se especificado
        if (config.categorias && config.categorias.length > 0 && !config.categorias.includes(categoria)) {
          continue;
        }

        // Tentar extrair valores do texto - múltiplos padrões
        const valorAvaliacaoMatch = pl.text.match(/(?:avalia[çc][ãa]o|valor de avalia[çc][ãa]o|valor\s*avalia)[\s:]*R?\$?\s*([\d.,]+)/i) ||
                                   pl.text.match(/(?:valor)\s*(?:de\s*)?(?:avalia)[\s:]*R?\$?\s*([\d.,]+)/i);
        const valorMinimoMatch = pl.text.match(/(?:lance m[íi]nimo|valor m[íi]nimo|pre[çc]o m[íi]nimo|lance\s*inicial)[\s:]*R?\$?\s*([\d.,]+)/i) ||
                                 pl.text.match(/(?:m[íi]nimo)[\s:]*R?\$?\s*([\d.,]+)/i);
        const lanceAtualMatch = pl.text.match(/(?:lance atual|maior lance|lance\s*maior)[\s:]*R?\$?\s*([\d.,]+)/i);

        // Também tentar extrair de data-attributes se existirem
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

        // Fallback para regex no texto
        if (valorAvaliacao === 0 && valorAvaliacaoMatch) {
          valorAvaliacao = parseCurrency(valorAvaliacaoMatch[1]);
        }
        if (valorMinimo === 0 && valorMinimoMatch) {
          valorMinimo = parseCurrency(valorMinimoMatch[1]);
        }
        if (!lanceAtual && lanceAtualMatch) {
          lanceAtual = parseCurrency(lanceAtualMatch[1]);
        }

        // Se ainda não tem valor mínimo, estimar como 50% da avaliação
        if (valorMinimo === 0 && valorAvaliacao > 0) {
          valorMinimo = Math.round(valorAvaliacao * 0.5);
        }

        // Extrair localização do lote (pode ser diferente do evento)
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

        // Extrair número do lote
        const loteNumMatch = pl.text.match(/(?:lote|LOTE|Lote)[\s:]*([A-Z]?\d+)/i) ||
                             pl.text.match(/^([A-Z]?\d{1,4})[\s\-\.]/) ||
                             pl.text.match(/\b([A-Z]\d{1,3})\b/); // L1, L23, etc
        const numeroLote = loteNumMatch ? loteNumMatch[1] : `L${pl.index + 1}`;

        // Usar data do evento
        const dataLeilao = parseDate(evento.dataPrimeiroLeilao || '', evento.horaLeilao || undefined) || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        // Calcular desconto
        let desconto: number | undefined;
        if (valorAvaliacao > 0 && valorMinimo > 0) {
          desconto = Math.round(((valorAvaliacao - valorMinimo) / valorAvaliacao) * 100);
        }

        // Extrair imagem do lote se tiver
        let imagemUrl = pl.imageUrl || evento.imageUrl;
        if (!imagemUrl && pl.html) {
          const imgMatch = pl.html.match(/<img[^>]+src=["']([^"']+)["']/i);
          if (imgMatch) imagemUrl = imgMatch[1];
        }

        // Verificar se tem edital/link específico do lote
        let editalUrl = '';
        if (pl.link && pl.link.includes('lote')) {
          editalUrl = pl.link;
        } else if (pl.structuredData && pl.structuredData.url) {
          editalUrl = pl.structuredData.url;
        }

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
          modalidade: evento.tipo,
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

async function saveLote(loteData: VipLote, imageHandler?: ImageHandler, page?: Page): Promise<boolean> {
  try {
    const sourceLotRef = `VIP-${loteData.eventoId}-${loteData.numeroLote}`;

    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: 'vip_leiloes',
          source_lot_ref: sourceLotRef,
        }
      },
    });

    const assetType = mapVipCategoriaToAssetType(loteData.categoria);
    const appraisalValue = loteData.valorAvaliacao > 0 ? new Prisma.Decimal(loteData.valorAvaliacao) : null;
    const minimumBid = loteData.valorMinimo > 0 ? new Prisma.Decimal(loteData.valorMinimo) : null;
    const discountPct = loteData.desconto !== undefined ? new Prisma.Decimal(loteData.desconto) : null;

    // Calcular opportunity_score
    const discountPctNum = loteData.desconto || 0;
    const attrs: any = {
      sourceUrl: `https://www.leilaovip.com.br/evento/detalhes/${loteData.eventoId}`,
      eventoId: loteData.eventoId,
      eventoTitulo: loteData.eventoTitulo,
      numeroLote: loteData.numeroLote,
      codigoEvento: loteData.rawData.evento?.codigo,
      comitente: loteData.rawData.evento?.comitente,
      comitenteLogo: loteData.rawData.evento?.comitenteLogo,
      modalidade: loteData.modalidade,
      tipoEvento: loteData.rawData.evento?.tipo,
      qtdLeiloes: loteData.rawData.evento?.qtdLeiloes,
      statusEvento: loteData.rawData.evento?.status,
      categoriaOriginal: loteData.categoria,
      rawData: loteData.rawData,
    };

    const scoreResult = calculateOpportunityScore({
      discountPct: discountPctNum,
      assetType: assetType as "property" | "vehicle",
      riskFactors: {
        occupied: false, // VIP não expõe essa info facilmente
        hasLiens: loteData.rawData.evento?.tipo?.toLowerCase().includes('judicial') || false,
        auctionModality: loteData.modalidade?.toLowerCase().includes('presencial') ? 'presencial' : 'online',
        isCapital: false, // Não disponível
        condition: 'unknown',
      }
    });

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
      source: 'vip_leiloes',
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
      opportunity_score: scoreResult.score,
      auction_date: loteData.dataLeilao,
      auction_modality: loteData.modalidade,
      image_url: processedImageUrl,
      attributes: { ...attrs, allImages },
      raw_payload: loteData.rawData,
    };

    let lotId: string;
    let isNewLot = false;

    if (existing) {
      await db.lot.update({
        where: {
          source_source_lot_ref: {
            source: 'vip_leiloes',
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
          opportunity_score: lotData.opportunity_score,
          auction_date: lotData.auction_date,
          auction_modality: lotData.auction_modality,
          image_url: lotData.image_url,
          attributes: lotData.attributes,
          updated_at: new Date(),
        },
      });
      lotId = existing.lot_id;
      console.log(`  🔄 Atualizado: ${sourceLotRef} - ${lotData.title.substring(0, 60)} (Score: ${scoreResult.score})`);
    } else {
      const created = await db.lot.create({ data: lotData });
      lotId = created.lot_id;
      isNewLot = true;
      console.log(`  ✅ Salvo: ${sourceLotRef} - ${lotData.title.substring(0, 60)} (Score: ${scoreResult.score})`);
    }

    // Create default viability if it doesn't exist and lot has appraisal value
    if (lotId && lotData.appraisal_value) {
      const existingViability = await db.lotViability.findUnique({ where: { lot_id: lotId } });
      if (!existingViability) {
        const appraisalValueNum = Number(lotData.appraisal_value);
        const viabilityResult = calculateViability({
          appraisalValue: appraisalValueNum,
          desiredDiscountPct: 30,
        });
        await db.lotViability.create({
          data: {
            lot_id: lotId,
            name: 'Moderado (padrão)',
            desired_discount_pct: 30,
            itbi_pct: DEFAULT_COSTS.itbi_pct,
            registro_cost: DEFAULT_COSTS.registro,
            condominio_debt: 0,
            iptu_debt: 0,
            commission_pct: DEFAULT_COSTS.commission_pct,
            renovation_cost: 0,
            max_bid: viabilityResult.max_bid,
            total_cost: viabilityResult.total_cost,
            roi_pct: viabilityResult.roi_pct ?? null,
            break_even_months: viabilityResult.break_even_months ?? null,
            appraisal_pct: viabilityResult.appraisal_pct,
          }
        });
        console.log(`  💰 Viabilidade padrão criada para lote ${lotId}`);
      }
    }

    return true;
  } catch (error) {
    console.error(`Erro ao salvar lote:`, error);
    return false;
  }
}

export async function runVipLeiloesScraper(config: VipLeiloesConfig): Promise<ScraperResult> {
  const result: ScraperResult = {
    success: false,
    stats: { totalFound: 0, totalSaved: 0, totalErrors: 0 },
    errors: [],
  };

  let browser: Browser | null = null;

  try {
    console.log('🚀 Iniciando scraper VIP Leilões...');
    console.log(`📄 Máximo de páginas: ${config.maxPages}`);
    if (config.estado) console.log(`🗺️  Estado: ${config.estado}`);
    if (config.categorias) console.log(`📦 Categorias: ${config.categorias.join(', ')}`);

    browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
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
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      },
    });

    // Stealth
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

    // Acessar página inicial para obter cookies e passar Cloudflare
    console.log('\n🔐 Acessando site para estabelecer sessão...');
    await page.goto('https://www.leilaovip.com.br/agenda', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(8000);

    // Buscar eventos
    console.log('\n🔍 Buscando eventos...');
    const eventos = await fetchEventos(page, config);

    if (eventos.length === 0) {
      result.errors.push({
        step: 'fetch_eventos',
        message: 'Nenhum evento encontrado',
      });
      return result;
    }

    console.log(`✅ Total de eventos encontrados: ${eventos.length}`);

    // Para cada evento, buscar lotes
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

    console.log('\n✅ Scraping VIP Leilões concluído!');
    console.log(`   Eventos processados: ${eventos.length}`);
    console.log(`   Total de lotes encontrados: ${totalLotes}`);
    console.log(`   Lotes salvos: ${result.stats.totalSaved}`);
    console.log(`   Erros: ${result.stats.totalErrors}`);

  } catch (error) {
    console.error('💥 Erro fatal no scraper VIP Leilões:', error);
    result.success = false;
    result.errors.push({
      step: 'fatal',
      message: String(error),
    });
  } finally {
    if (browser) {
      await browser.close();
    }
    await db.$disconnect();
  }

  return result;
}

// Config padrão para uso direto
export const defaultVipConfig: VipLeiloesConfig = {
  maxPages: 10,
  delayMs: 2000,
  onlyActive: true,
};