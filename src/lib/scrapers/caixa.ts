// Scraper para o site venda-imoveis.caixa.gov.br

import { BaseScraper } from './base';
import { ScrapedLot, ScraperConfig } from './types';

export class CaixaScraper extends BaseScraper {
  constructor(config?: Partial<ScraperConfig>) {
    super({
      baseUrl: 'https://venda-imoveis.caixa.gov.br',
      maxPages: 50,
      delayMs: 3000, // Respeitoso com o servidor
      timeoutMs: 30000,
      ...config,
    });
  }

  getSourceName(): string {
    return 'caixa';
  }

  getListPageUrl(page: number): string {
    // URL de listagem da Caixa - ajuste conforme a estrutura real do site
    return `${this.config.baseUrl}/sistema/busca-imovel-resultado.asp?pagina=${page}`;
  }

  async scrapeListPage(page: number): Promise<ScrapedLot[]> {
    const url = this.getListPageUrl(page);

    try {
      const response = await this.fetchWithTimeout(url);
      const html = await response.text();

      // Parse do HTML para extrair lista de imóveis
      return this.parseListPage(html, page);
    } catch (error) {
      this.addError('list', `Falha ao buscar página ${page}: ${error}`, url);
      return [];
    }
  }

  async scrapeDetailPage(url: string): Promise<Partial<ScrapedLot>> {
    try {
      const response = await this.fetchWithTimeout(url);
      const html = await response.text();

      return this.parseDetailPage(html, url);
    } catch (error) {
      this.addError('detail', `Falha ao buscar detalhes: ${error}`, url);
      return {};
    }
  }

  protected async fetchWithTimeout(url: string): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': this.config.userAgent!,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  protected parseListPage(html: string, page: number): ScrapedLot[] {
    const lots: ScrapedLot[] = [];

    // Regex para encontrar cards de imóveis na página de listagem
    // A estrutura real pode variar - ajuste conforme o HTML real da Caixa

    // Padrão 1: Links para detalhes do imóvel
    const detailLinkRegex = /<a[^>]+href=["']([^"']*detalhe[^"']*)["'][^>]*>/gi;
    let match;
    const detailUrls: string[] = [];

    while ((match = detailLinkRegex.exec(html)) !== null) {
      const href = match[1];
      const fullUrl = href.startsWith('http') ? href : `${this.config.baseUrl}${href}`;
      detailUrls.push(fullUrl);
    }

    // Se não encontrar links de detalhe, tenta extrair dados direto da listagem
    if (detailUrls.length === 0) {
      return this.parseListPageDirect(html);
    }

    // Para cada URL de detalhe, extrai dados básicos da listagem
    // (o detalhe completo será buscado em scrapeDetailPage)
    const cardRegex = /<div[^>]*class=["'][^"']*(?:card|imovel|item)[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;

    let cardMatch;
    let index = 0;
    while ((cardMatch = cardRegex.exec(html)) !== null && index < detailUrls.length) {
      const cardHtml = cardMatch[1];
      const lot = this.extractLotFromCard(cardHtml, detailUrls[index]);
      if (lot) {
        lots.push(lot);
      }
      index++;
    }

    return lots;
  }

  protected parseListPageDirect(html: string): ScrapedLot[] {
    const lots: ScrapedLot[] = [];

    // Tenta extrair dados direto da tabela/listagem
    // Procura por padrões comuns em tabelas de imóveis
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let match;

    while ((match = rowRegex.exec(html)) !== null) {
      const rowHtml = match[1];
      const lot = this.extractLotFromRow(rowHtml);
      if (lot) {
        lots.push(lot);
      }
    }

    return lots;
  }

  protected extractLotFromCard(cardHtml: string, detailUrl: string): ScrapedLot | null {
    try {
      // Extrai matrícula/referência
      const matriculaMatch = cardHtml.match(/matr[ií]cula[:\s]*([A-Z0-9\-\/]+)/i) ||
                             cardHtml.match(/refer[eê]ncia[:\s]*([A-Z0-9\-\/]+)/i) ||
                             cardHtml.match(/c[oó]digo[:\s]*([A-Z0-9\-\/]+)/i);
      const source_lot_ref = matriculaMatch?.[1]?.trim() || `CAIXA-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;

      // Extrai título/localização
      const titleMatch = cardHtml.match(/<h[2-4][^>]*>([^<]+)<\/h[2-4]>/i) ||
                         cardHtml.match(/<strong[^>]*>([^<]+)<\/strong>/i) ||
                         cardHtml.match(/title=["']([^"']+)["']/i);
      const title = titleMatch?.[1]?.trim() || 'Imóvel Caixa';

      // Extrai cidade/estado
      const locationMatch = cardHtml.match(/([A-Za-zÀ-ÿ\s]+)\s*\/\s*([A-Z]{2})/);
      const city = locationMatch?.[1]?.trim() || '';
      const state = locationMatch?.[2]?.trim() || '';

      // Extrai valores
      const appraisalMatch = cardHtml.match(/(?:avalia[cç][aã]o|valor\s*de\s*avalia[cç][aã]o)[^\d]*([\d\.]+,\d{2})/i);
      const minimumMatch = cardHtml.match(/(?:lance\s*m[ií]nimo|valor\s*m[ií]nimo)[^\d]*([\d\.]+,\d{2})/i);

      const appraisal_value = this.parseBrazilianCurrency(appraisalMatch?.[1]);
      const minimum_bid = this.parseBrazilianCurrency(minimumMatch?.[1]);

      // Extrai data do leilão
      const dateMatch = cardHtml.match(/(\d{2}\/\d{2}\/\d{4})/);
      const auction_date = dateMatch?.[1] ? this.parseBrazilianDate(dateMatch[1]) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      // Extrai modalidade
      const modalityMatch = cardHtml.match(/(online|presencial|misto)/i);
      const auction_modality = (modalityMatch?.[1]?.toLowerCase() as 'online' | 'presencial' | 'misto') || 'online';

      // Extrai imagem
      const imgMatch = cardHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
      const image_url = imgMatch?.[1]?.startsWith('http') ? imgMatch[1] :
                        imgMatch?.[1] ? `${this.config.baseUrl}${imgMatch[1]}` : undefined;

      if (!city || !state || !appraisal_value || !minimum_bid) {
        return null; // Dados insuficientes
      }

      return {
        source_lot_ref,
        title: `${title} - ${city}/${state}`,
        appraisal_value,
        minimum_bid,
        state,
        city,
        auction_date,
        auction_modality,
        edital_url: detailUrl,
        image_url,
        attributes: {},
        raw_payload: { card_html: cardHtml.substring(0, 5000) },
      };
    } catch (error) {
      this.addError('list', `Erro ao extrair lote do card: ${error}`, detailUrl);
      return null;
    }
  }

  protected extractLotFromRow(rowHtml: string): ScrapedLot | null {
    try {
      // Extrai células da tabela
      const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let match;

      while ((match = cellRegex.exec(rowHtml)) !== null) {
        cells.push(match[1].replace(/<[^>]+>/g, '').trim());
      }

      if (cells.length < 5) return null;

      // Mapeia colunas baseado na estrutura típica da Caixa
      // Ajuste os índices conforme a tabela real
      const source_lot_ref = cells[0] || `CAIXA-${Date.now()}`;
      const title = cells[1] || 'Imóvel Caixa';
      const location = cells[2] || '';
      const appraisalStr = cells[3] || '';
      const minimumStr = cells[4] || '';
      const dateStr = cells[5] || '';

      const locationMatch = location.match(/([A-Za-zÀ-ÿ\s]+)\s*\/\s*([A-Z]{2})/);
      const city = locationMatch?.[1]?.trim() || '';
      const state = locationMatch?.[2]?.trim() || '';

      const appraisal_value = this.parseBrazilianCurrency(appraisalStr);
      const minimum_bid = this.parseBrazilianCurrency(minimumStr);
      const auction_date = dateStr ? this.parseBrazilianDate(dateStr) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      if (!city || !state || !appraisal_value || !minimum_bid) {
        return null;
      }

      return {
        source_lot_ref,
        title: `${title} - ${city}/${state}`,
        appraisal_value,
        minimum_bid,
        state,
        city,
        auction_date,
        auction_modality: 'online',
        attributes: {},
        raw_payload: { row_cells: cells },
      };
    } catch (error) {
      this.addError('list', `Erro ao extrair lote da linha: ${error}`);
      return null;
    }
  }

  protected parseDetailPage(html: string, url: string): Partial<ScrapedLot> {
    const result: Partial<ScrapedLot> = {};

    try {
      // Extrai descrição completa
      const descMatch = html.match(/<div[^>]*class=["'][^"']*(?:descricao|detalhes|description)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) ||
                        html.match(/<section[^>]*id=["']detalhes["'][^>]*>([\s\S]*?)<\/section>/i);
      if (descMatch) {
        result.description = descMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 5000);
      }

      // Extrai endereço completo
      const addrMatch = html.match(/(?:endere[cç]o|localiza[cç][aã]o)[^\w]*([\w\s\-,.\/]+)/i);
      if (addrMatch) {
        result.address = addrMatch[1].trim();
      }

      // Extrai bairro
      const neighMatch = html.match(/(?:bairro|distrito)[^\w]*([\w\s\-]+)/i);
      if (neighMatch) {
        result.neighborhood = neighMatch[1].trim();
      }

      // Extrai área, quartos, vagas, tipo
      const areaMatch = html.match(/(?:[aá]rea|metragem)[^\d]*(\d+(?:[.,]\d+)?)\s*m?[²2]/i);
      const bedroomsMatch = html.match(/(?:quartos?|dormit[oó]rios?)[^\d]*(\d+)/i);
      const parkingMatch = html.match(/(?:vagas?|garagens?)[^\d]*(\d+)/i);
      const typeMatch = html.match(/(?:tipo|category)[^\w]*([\w\s]+)/i);

      const attributes: Record<string, unknown> = {};
      if (areaMatch) attributes.area_m2 = parseFloat(areaMatch[1].replace(',', '.'));
      if (bedroomsMatch) attributes.bedrooms = parseInt(bedroomsMatch[1]);
      if (parkingMatch) attributes.parking_spaces = parseInt(parkingMatch[1]);
      if (typeMatch) attributes.property_type = typeMatch[1].trim().toLowerCase();

      // Situação de ocupação
      const occupancyMatch = html.match(/(?:ocupa[cç][aã]o|situa[cç][aã]o)[^\w]*(livre|ocupado|desocupado)/i);
      if (occupancyMatch) {
        const occ = occupancyMatch[1].toLowerCase();
        attributes.occupancy_status = occ === 'livre' || occ === 'desocupado' ? 'free' : 'occupied';
      }

      if (Object.keys(attributes).length > 0) {
        result.attributes = attributes;
      }

      // Extrai URL do PDF do edital
      const pdfMatch = html.match(/<a[^>]+href=["']([^"']+\.pdf)["']/i);
      if (pdfMatch) {
        result.edital_pdf_url = pdfMatch[1].startsWith('http') ? pdfMatch[1] : `${this.config.baseUrl}${pdfMatch[1]}`;
      }

      // Salva HTML bruto para reprocessamento futuro
      result.raw_payload = { detail_html: html.substring(0, 10000) };

    } catch (error) {
      this.addError('detail', `Erro ao parsear detalhes: ${error}`, url);
    }

    return result;
  }

  protected parseBrazilianCurrency(str?: string): number {
    if (!str) return 0;
    // Remove pontos de milhar, substitui vírgula por ponto
    const cleaned = str.replace(/\./g, '').replace(',', '.');
    const value = parseFloat(cleaned);
    return isNaN(value) ? 0 : value;
  }

  protected parseBrazilianDate(str: string): Date {
    // Formato DD/MM/YYYY
    const match = str.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (match) {
      return new Date(parseInt(match[3]), parseInt(match[2]) - 1, parseInt(match[1]));
    }
    return new Date();
  }
}

// Função helper para executar o scraper
export async function runCaixaScraper(maxPages?: number) {
  const scraper = new CaixaScraper();
  return await scraper.run(maxPages);
}