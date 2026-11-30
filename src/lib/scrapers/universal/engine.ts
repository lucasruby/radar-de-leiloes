/**
 * Universal Scraper Engine
 * Motor principal que orquestra todo o processo de scraping
 */

import { chromium, type Browser, type BrowserContext, type Page, type Request, type Response } from "playwright";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { calculateOpportunityScore } from "@/lib/utils/scoring";
import { calculateViability, DEFAULT_COSTS } from "@/lib/utils/viability";
import { loadSiteConfig } from "./config";
import { ImageHandler } from "./image-handler";
import { LLMExtractor } from "./extractors";
import type {
  SiteConfig,
  ScraperRunOptions,
  ScraperProgress,
  ScrapedEvent,
  ScrapedLot,
  ScrapedResult,
  ScrapedError,
  Logger,
  EngineContext,
} from "./types";
import { categorizeItem, mapCategoryToAssetType, parseCurrencyToCents } from "./categorize";

// ============================================
// LOGGER PADRÃO
// ============================================

const defaultLogger: Logger = {
  info: (msg, meta) => console.log(`[INFO] ${msg}`, meta || ""),
  warn: (msg, meta) => console.warn(`[WARN] ${msg}`, meta || ""),
  error: (msg, meta) => console.error(`[ERROR] ${msg}`, meta || ""),
  debug: (msg, meta) => console.debug(`[DEBUG] ${msg}`, meta || ""),
};

// ============================================
// MOTOR PRINCIPAL
// ============================================

export class UniversalScraperEngine {
  private config: SiteConfig;
  private logger: Logger;
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private imageHandler: ImageHandler;
  private extractor: LLMExtractor;
  private startTime: number;
  private requestCount = 0;
  private lastRequestTime = 0;
  private cookies = new Map<string, string>();

  // Opções resolvidas (com defaults)
  private resolvedOptions: {
    maxEvents: number;
    maxLotsPerEvent: number;
    state: string | undefined;
    categories: string[] | undefined;
    onlyActive: boolean;
    eventUrls: string[];
    headless: boolean;
    timeoutMs: number;
    persist: boolean;
    onProgress: (progress: ScraperProgress) => void;
    logger: Logger;
  };

  // Resultados
  private events: ScrapedEvent[] = [];
  private lots: ScrapedLot[] = [];
  private errors: ScrapedError[] = [];

  constructor(siteIdOrConfig: string | SiteConfig, options: ScraperRunOptions = {}) {
    this.config = typeof siteIdOrConfig === "string"
      ? loadSiteConfig(siteIdOrConfig)
      : siteIdOrConfig;

    this.resolvedOptions = {
      maxEvents: options.maxEvents ?? 50,
      maxLotsPerEvent: options.maxLotsPerEvent ?? 100,
      state: options.state,
      categories: options.categories,
      onlyActive: options.onlyActive ?? true,
      eventUrls: options.eventUrls ?? [],
      headless: options.headless ?? true,
      timeoutMs: options.timeoutMs ?? 300000,
      persist: options.persist ?? true,
      onProgress: options.onProgress ?? (() => {}),
      logger: options.logger ?? defaultLogger,
    };
    this.logger = this.resolvedOptions.logger;
    this.startTime = Date.now();

    this.imageHandler = new ImageHandler(this.config.images || {}, this.logger);
    this.extractor = new LLMExtractor(this.logger);
  }

  /** Getter para compatibilidade */
  private get options() {
    return this.resolvedOptions;
  }

  /** Executa o scraper completo */
  async run(): Promise<ScrapedResult> {
    this.logger.info(`Iniciando scraper universal: ${this.config.name} (${this.config.id})`);

    try {
      await this.init();
      await this.authenticate();

      let eventUrls = this.options.eventUrls;

      if (eventUrls.length === 0) {
        this.reportProgress("discovery", 0, 0, "Descobrindo URLs de eventos...");
        eventUrls = await this.discoverEvents();
      }

      this.reportProgress("listing", 0, eventUrls.length, `Processando ${eventUrls.length} eventos...`);

      for (let i = 0; i < eventUrls.length && i < this.options.maxEvents; i++) {
        const url = eventUrls[i];
        this.reportProgress("listing", i + 1, eventUrls.length, `Evento ${i + 1}/${eventUrls.length}`, undefined, undefined);

        try {
          await this.processEvent(url);
        } catch (error) {
          this.addError("listing", `Erro ao processar evento ${url}: ${error}`, url);
        }

        await this.respectRateLimit();
      }

      if (this.options.persist) {
        this.reportProgress("save", 0, 1, "Salvando no banco de dados...");
        await this.persistToDatabase();
      }

      this.reportProgress("complete", 1, 1, "Scraping concluído!");

      return this.buildResult();
    } catch (error) {
      this.logger.error("Erro fatal no scraper", { error: String(error) });
      this.addError("fatal", String(error));
      return this.buildResult();
    } finally {
      await this.cleanup();
    }
  }

  /** Inicializa browser e contexto */
  private async init(): Promise<void> {
    this.reportProgress("init", 0, 1, "Iniciando browser...");

    this.browser = await chromium.launch({
      headless: this.options.headless,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-blink-features=AutomationControlled",
        "--disable-web-security",
        "--disable-features=IsolateOrigins,site-per-process",
      ],
    });

    this.context = await this.browser.newContext({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1920, height: 1080 },
      locale: "pt-BR",
      timezoneId: "America/Sao_Paulo",
      extraHTTPHeaders: {
        "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        ...this.config.headers,
      },
    });

    // Stealth
    await this.context.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
      (window as any).chrome = { runtime: {} };
    });

    // Cookies iniciais
    if (this.config.cookies) {
      await this.context.addCookies(this.config.cookies.map((c) => ({
        name: c.name,
        value: c.value,
        domain: c.domain,
        path: c.path || "/",
        httpOnly: c.httpOnly ?? true,
        secure: c.secure ?? true,
        sameSite: c.sameSite ?? "Lax",
      })));
    }

    this.page = await this.context.newPage();

    // Intercepta requisições para rate limiting
    this.page.on("request", () => this.onRequest());
    this.page.on("response", (res) => this.onResponse(res));
  }

  /** Autenticação se necessária */
  private async authenticate(): Promise<void> {
    if (!this.config.auth || this.config.auth.type === "none") return;

    this.reportProgress("auth", 0, 1, "Autenticando...");

    const auth = this.config.auth;

    switch (auth.type) {
      case "cookies":
        // Cookies já adicionados no init
        break;

      case "login_form":
        if (!auth.loginUrl || !this.page) throw new Error("Login form requer loginUrl e page");

        await this.page.goto(auth.loginUrl, { waitUntil: "domcontentloaded" });

        if (auth.usernameSelector && auth.passwordSelector && auth.submitSelector) {
          // Credenciais de env vars
          const username = process.env[auth.envVars?.[0] || "SCRAPER_USERNAME"];
          const password = process.env[auth.envVars?.[1] || "SCRAPER_PASSWORD"];

          if (username && password) {
            await this.page.fill(auth.usernameSelector, username);
            await this.page.fill(auth.passwordSelector, password);
            await this.page.click(auth.submitSelector);
            await this.page.waitForLoadState("networkidle");
          }
        }
        break;

      case "header":
        // Headers já configurados no context
        break;
    }

    // Salva cookies após login
    if (this.context) {
      const cookies = await this.context.cookies();
      for (const cookie of cookies) {
        this.cookies.set(cookie.name, cookie.value);
      }
    }
  }

  /** Descobre URLs de eventos conforme estratégia */
  private async discoverEvents(): Promise<string[]> {
    const discovery = this.config.discovery;
    const urls: string[] = [];

    switch (discovery.strategy) {
      case "pagination":
        urls.push(...await this.discoverByPagination());
        break;
      case "api":
        urls.push(...await this.discoverByApi());
        break;
      case "sitemap":
        urls.push(...await this.discoverBySitemap());
        break;
      case "calendar":
        urls.push(...await this.discoverByCalendar());
        break;
      case "custom":
        urls.push(...await this.discoverCustom());
        break;
    }

    // Filtros
    let filtered = urls.slice(0, discovery.maxPages || this.options.maxEvents);

    if (this.options.state) {
      // Filtro por estado seria aplicado no processEvent
    }

    this.logger.info(`Descobertos ${filtered.length} URLs de eventos`);
    return filtered;
  }

  /** Descoberta por paginação */
  private async discoverByPagination(): Promise<string[]> {
    const urls: string[] = [];
    const pagination = this.config.discovery.pagination;

    if (!pagination || !this.page) return urls;

    let currentPage = pagination.startValue || 1;
    const maxPages = pagination.maxPages || this.options.maxEvents;
    let hasMore = true;

    while (hasMore && currentPage <= maxPages) {
      let pageUrl: string;

      switch (pagination.type) {
        case "query_param":
          const baseUrl = this.config.discovery.startUrls[0];
          const separator = baseUrl.includes("?") ? "&" : "?";
          pageUrl = `${baseUrl}${separator}${pagination.paramName || "page"}=${currentPage}`;
          break;
        case "path":
          pageUrl = pagination.urlPattern?.replace("{page}", String(currentPage)) || "";
          break;
        case "ajax":
          // Seria implementado via page.evaluate
          pageUrl = this.config.discovery.startUrls[0];
          break;
        default:
          pageUrl = this.config.discovery.startUrls[0];
      }

      if (!pageUrl) break;

      try {
        this.logger.debug(`Descobrindo página ${currentPage}: ${pageUrl}`);
        await this.page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        await this.page.waitForTimeout(2000);

        // Extrai URLs dos itens
        const itemUrls = await this.page.evaluate((selector) => {
          const items = document.querySelectorAll(selector);
          return Array.from(items).map((el) => {
            const link = el.querySelector("a[href]") as HTMLAnchorElement;
            return link?.href || "";
          }).filter(Boolean);
        }, this.config.listing.itemSelector);

        if (itemUrls.length === 0) {
          hasMore = false;
          break;
        }

        urls.push(...itemUrls);
        this.logger.debug(`  Encontrados ${itemUrls.length} itens na página ${currentPage}`);

        // Verifica se tem próxima página
        if (pagination.type === "next_button" && pagination.nextButtonSelector) {
          const hasNext = await this.page.$(pagination.nextButtonSelector);
          if (!hasNext) hasMore = false;
        } else if (itemUrls.length < 10) {
          hasMore = false;
        }

        currentPage++;
      } catch (error) {
        this.logger.warn(`Erro na página ${currentPage}`, { error: String(error) });
        hasMore = false;
      }
    }

    return urls;
  }

  /** Descoberta por API */
  private async discoverByApi(): Promise<string[]> {
    const urls: string[] = [];
    const api = this.config.discovery.api;

    if (!api || !this.page) return urls;

    let hasMore = true;
    let page = 1;
    const maxPages = this.config.discovery.maxPages || this.options.maxEvents;

    while (hasMore && page <= maxPages) {
      try {
        const body = { ...api.bodyTemplate, [api.pageParam || "page"]: page };

        const response = await (api.method === "GET"
          ? this.page.request.get(api.endpoint, { headers: api.headers, params: body as Record<string, string | number | boolean> })
          : this.page.request.post(api.endpoint, { headers: api.headers, data: body }));

        if (!response.ok()) break;

        const data = await response.json();
        const items = this.getNestedValue(data, api.itemsPath);

        if (!Array.isArray(items) || items.length === 0) {
          hasMore = false;
          break;
        }

        for (const item of items) {
          const url = this.getNestedValue(item, "url") || this.getNestedValue(item, "link") || this.getNestedValue(item, "detailUrl");
          if (url) urls.push(url);
        }

        // Verifica próxima página
        if (api.nextPagePath) {
          const next = this.getNestedValue(data, api.nextPagePath);
          if (!next) hasMore = false;
        } else if (items.length < 20) {
          hasMore = false;
        }

        page++;
      } catch (error) {
        this.logger.warn("Erro na descoberta por API", { error: String(error) });
        break;
      }
    }

    return urls;
  }

  /** Descoberta por sitemap */
  private async discoverBySitemap(): Promise<string[]> {
    // Implementação simplificada
    return this.config.discovery.startUrls;
  }

  /** Descoberta por calendário */
  private async discoverByCalendar(): Promise<string[]> {
    // Implementação simplificada
    return this.config.discovery.startUrls;
  }

  /** Descoberta customizada */
  private async discoverCustom(): Promise<string[]> {
    if (!this.page || !this.config.discovery.customSelector) return [];

    await this.page.goto(this.config.discovery.startUrls[0], { waitUntil: "domcontentloaded" });

    return await this.page.evaluate((selector) => {
      const elements = document.querySelectorAll(selector);
      return Array.from(elements).map((el) => {
        const link = el.querySelector("a[href]") as HTMLAnchorElement;
        return link?.href || "";
      }).filter(Boolean);
    }, this.config.discovery.customSelector);
  }

  /** Processa um evento individual */
  private async processEvent(url: string): Promise<void> {
    if (!this.page) return;

    try {
      await this.page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

      // Aguarda seletor se configurado
      if (this.config.detail.waitForSelector) {
        await this.page.waitForSelector(this.config.detail.waitForSelector, { timeout: 10000 }).catch(() => {});
      }

      const html = await this.page.content();

      // Extrai dados do evento
      const eventData = await this.extractor.extractFields(html, this.config.detail.fields, url);

      const event: ScrapedEvent = {
        externalId: String(eventData.externalId || this.hash(url)),
        title: String(eventData.title || "Sem título"),
        url,
        imageUrl: eventData.imageUrl as string,
        status: eventData.status as any,
        type: eventData.type as any,
        auctionDate: eventData.auctionDate ? new Date(String(eventData.auctionDate)) : undefined,
        secondAuctionDate: eventData.secondAuctionDate ? new Date(String(eventData.secondAuctionDate)) : undefined,
        auctionTime: eventData.auctionTime as string,
        modality: eventData.modality as string,
        organizer: eventData.organizer as string,
        organizerLogo: eventData.organizerLogo as string,
        code: eventData.code as string,
        segment: eventData.segment as string,
        state: eventData.state as string,
        city: eventData.city as string,
        address: eventData.address as string,
        neighborhood: eventData.neighborhood as string,
        zipCode: eventData.zipCode as string,
        lotCount: Number(eventData.lotCount) || 0,
        rawData: { ...eventData, html: html.slice(0, 2000) },
      };

      // Filtros
      if (this.options.onlyActive && event.status === "encerrado") return;
      if (this.options.state && event.state && event.state !== this.options.state) return;

      // Extrai lotes se configurado
      if (this.config.detail.lots && this.config.listing.goToDetail) {
        event.lots = await this.extractLotsFromEvent(url, event.externalId, html);
      }

      this.events.push(event);

      // Baixa imagem de capa
      if (event.imageUrl) {
        await this.imageHandler.processImage(event.imageUrl, this.page);
      }

    } catch (error) {
      this.addError("detail", `Erro ao processar evento ${url}: ${error}`, url);
    }
  }

  /** Extrai lotes de dentro do evento */
  private async extractLotsFromEvent(eventUrl: string, eventExternalId: string, eventHtml: string): Promise<ScrapedLot[]> {
    const lotsConfig = this.config.detail.lots!;
    const lots: ScrapedLot[] = [];

    if (!this.page) return lots;

    try {
      let lotsHtml = eventHtml;

      // Se estratégia requer navegação separada
      if (lotsConfig.strategy === "api" && lotsConfig.api) {
        // Chama API de lotes
        const apiConfig = lotsConfig.api!;
        const response = await (apiConfig.method === "GET"
          ? this.page.request.get(apiConfig.endpoint, {
              headers: apiConfig.headers,
              params: { ...apiConfig.bodyTemplate, eventId: eventExternalId } as Record<string, string | number | boolean>,
            })
          : this.page.request.post(apiConfig.endpoint, {
              headers: apiConfig.headers,
              data: { ...apiConfig.bodyTemplate, eventId: eventExternalId },
            }));

        if (response.ok()) {
          const data = await response.json();
          const items = this.getNestedValue(data, lotsConfig.api.itemsPath);

          if (Array.isArray(items)) {
            for (const item of items.slice(0, this.options.maxLotsPerEvent)) {
              const lot = this.mapApiLotToScraped(item, eventExternalId, eventUrl);
              if (lot) lots.push(lot);
            }
          }
        }
      } else {
        // Extrai do HTML da página
        const extractedLots = await this.extractor.extractLots(eventHtml, eventUrl, eventExternalId);

        for (const lotData of extractedLots.slice(0, this.options.maxLotsPerEvent)) {
          const lot = this.mapExtractedLotToScraped(lotData, eventExternalId, eventUrl);
          if (lot) lots.push(lot);
        }
      }

      // Baixa imagens dos lotes em paralelo
      const imageUrls = lots.map((l) => l.imageUrl).filter(Boolean) as string[];
      if (imageUrls.length > 0) {
        await this.imageHandler.processImages(imageUrls, this.page);
      }

    } catch (error) {
      this.addError("lots", `Erro ao extrair lotes do evento ${eventExternalId}: ${error}`, eventUrl);
    }

    return lots;
  }

  /** Mapeia lote da API para ScrapedLot */
  private mapApiLotToScraped(item: any, eventExternalId: string, baseUrl: string): ScrapedLot | null {
    try {
      return {
        externalId: String(item.id || item.externalId || item.loteId || this.hash(JSON.stringify(item))),
        eventExternalId,
        lotNumber: String(item.numeroLote || item.loteNumero || item.lotNumber || item.number || ""),
        title: String(item.titulo || item.descricao || item.title || item.nome || "Sem título"),
        description: item.descricaoCompleta || item.description || item.detalhes,
        imageUrl: item.imagemUrl || item.imageUrl || item.foto?.url,
        appraisalValue: parseCurrencyToCents(item.valorAvaliacao || item.avaliacao || item.appraisalValue),
        minimumBid: parseCurrencyToCents(item.valorMinimo || item.lanceMinimo || item.minimumBid),
        currentBid: parseCurrencyToCents(item.lanceAtual || item.maiorLance || item.currentBid),
        discountPct: item.desconto || item.discountPct,
        state: item.estado || item.uf || item.state,
        city: item.cidade || item.city,
        neighborhood: item.bairro || item.neighborhood,
        address: item.endereco || item.address,
        category: item.categoria || item.category,
        assetType: mapCategoryToAssetType(item.categoria || item.category || ""),
        modality: item.modalidade || item.modality,
        auctionDate: item.dataLeilao ? new Date(item.dataLeilao) : undefined,
        editalUrl: item.editalUrl || item.pdfUrl || item.documentoUrl,
        attributes: this.extractAttributes(item),
        rawData: item,
      };
    } catch (e) {
      return null;
    }
  }

  /** Mapeia lote extraído por LLM para ScrapedLot */
  private mapExtractedLotToScraped(lotData: Partial<ScrapedLot>, eventExternalId: string, baseUrl: string): ScrapedLot | null {
    try {
      const category = (lotData.category as string) || this.guessCategory(lotData.title || "");
      const assetType = lotData.assetType || mapCategoryToAssetType(category);

      return {
        externalId: String(lotData.externalId || this.hash(lotData.title || "")),
        eventExternalId,
        lotNumber: String(lotData.lotNumber || `L${Date.now()}`),
        title: String(lotData.title || "Sem título"),
        description: lotData.description,
        imageUrl: lotData.imageUrl,
        appraisalValue: lotData.appraisalValue,
        minimumBid: lotData.minimumBid,
        currentBid: lotData.currentBid,
        discountPct: lotData.discountPct,
        state: lotData.state,
        city: lotData.city,
        neighborhood: lotData.neighborhood,
        address: lotData.address,
        category,
        assetType,
        modality: lotData.modality,
        auctionDate: lotData.auctionDate ? new Date(String(lotData.auctionDate)) : undefined,
        editalUrl: lotData.editalUrl,
        attributes: lotData.attributes || {},
        rawData: lotData.rawData,
      };
    } catch (e) {
      return null;
    }
  }

  /** Persiste no banco de dados */
  private async persistToDatabase(): Promise<void> {
    this.logger.info(`Salvando ${this.events.length} eventos e ${this.lots.length} lotes...`);

    for (const event of this.events) {
      for (const lot of event.lots || []) {
        await this.saveLot(lot, event);
        this.lots.push(lot);
      }
    }
  }

  /** Salva um lote no banco */
  private async saveLot(lot: ScrapedLot, event: ScrapedEvent): Promise<void> {
    const sourceLotRef = `${this.config.source.toUpperCase()}-${event.externalId}-${lot.lotNumber}`;

    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: this.config.source,
          source_lot_ref: sourceLotRef,
        },
      },
    });

    const assetType = lot.assetType || "other";
    const appraisalValue = lot.appraisalValue ? new Prisma.Decimal(lot.appraisalValue / 100) : null;
    const minimumBid = lot.minimumBid ? new Prisma.Decimal(lot.minimumBid / 100) : null;
    const discountPct = lot.discountPct !== undefined ? new Prisma.Decimal(lot.discountPct) : null;

    // Calcula opportunity_score
    const discountPctNum = lot.discountPct || 0;
    const isProperty = assetType === "property";
    const isVehicle = assetType === "vehicle";

    const scoreResult = calculateOpportunityScore({
      discountPct: discountPctNum,
      assetType: isProperty ? "property" : isVehicle ? "vehicle" : "property",
      riskFactors: {
        occupied: false,
        hasLiens: event.type?.toLowerCase().includes("judicial") || false,
        auctionModality: lot.modality?.toLowerCase().includes("presencial") ? "presencial" : "online",
        isCapital: false,
        condition: "unknown",
      },
    });

    const attrs: any = {
      sourceUrl: event.url,
      eventExternalId: event.externalId,
      eventTitle: event.title,
      lotNumber: lot.lotNumber,
      eventCode: event.code,
      organizer: event.organizer,
      organizerLogo: event.organizerLogo,
      modality: lot.modality || event.modality,
      eventType: event.type,
      eventStatus: event.status,
      segment: event.segment,
      categoryOriginal: lot.category,
      rawData: lot.rawData,
    };

    const lotData = {
      source: this.config.source,
      source_lot_ref: sourceLotRef,
      asset_type: assetType,
      title: `${event.title} - ${lot.lotNumber}`,
      description: lot.description || lot.title,
      state: lot.state || event.state || "",
      city: lot.city || event.city || "",
      neighborhood: lot.neighborhood,
      address: lot.address,
      appraisal_value: appraisalValue,
      minimum_bid: minimumBid,
      discount_pct: discountPct,
      opportunity_score: scoreResult.score,
      auction_date: lot.auctionDate || event.auctionDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      auction_modality: lot.modality || event.modality || "online",
      image_url: lot.imageUrl,
      attributes: attrs,
      raw_payload: { event: event.rawData || {}, lot: lot.rawData || {} } as any,
    };

    if (existing) {
      await db.lot.update({
        where: {
          source_source_lot_ref: {
            source: this.config.source,
            source_lot_ref: sourceLotRef,
          },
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
      this.logger.debug(`Atualizado: ${sourceLotRef}`);
    } else {
      await db.lot.create({ data: lotData });
      this.logger.debug(`Salvo: ${sourceLotRef}`);
    }

    // Viabilidade padrão
    if (lotData.appraisal_value) {
      const existingViability = await db.lotViability.findUnique({
        where: { lot_id: existing?.lot_id || "" }
      }).catch(() => null);

      if (!existingViability) {
        const appraisalValueNum = Number(lotData.appraisal_value);
        const viabilityResult = calculateViability({
          appraisalValue: appraisalValueNum,
          desiredDiscountPct: 30,
        });

        await db.lotViability.create({
          data: {
            lot_id: existing?.lot_id || "", // Será preenchido após create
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
          },
        }).catch(() => {}); // Ignora erro se lot_id não encontrado
      }
    }
  }

  // ============================================
  // UTILITÁRIOS
  // ============================================

  private guessCategory(title: string): string {
    return categorizeItem(title);
  }

  private extractAttributes(item: any): Record<string, unknown> {
    const attrs: Record<string, unknown> = {};

    // Mapeia campos conhecidos
    const mappings: Record<string, string> = {
      area_m2: "area",
      bedrooms: "quartos",
      parking_spaces: "vagas",
      property_type: "tipoImovel",
      brand: "marca",
      model: "modelo",
      year: "ano",
      mileage: "quilometragem",
      plate_ending: "finalPlaca",
      condition: "estado",
    };

    for (const [ourKey, theirKey] of Object.entries(mappings)) {
      if (item[theirKey] !== undefined) {
        attrs[ourKey] = item[theirKey];
      }
    }

    return attrs;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split(".").reduce((o, k) => o?.[k], obj);
  }

  private hash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }

  /** Rate limiting */
  private async respectRateLimit(): Promise<void> {
    const rateLimit = this.config.rateLimit;
    if (!rateLimit) return;

    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    const minDelay = rateLimit.delayMs || (rateLimit.windowMs / rateLimit.requestsPerWindow);

    if (elapsed < minDelay) {
      await new Promise((r) => setTimeout(r, minDelay - elapsed));
    }
    this.lastRequestTime = Date.now();
  }

  private onRequest(): void {
    this.requestCount++;
  }

  private onResponse(res: Response): void {
    // Log de erros HTTP
    if (res.status() >= 400) {
      this.logger.warn(`HTTP ${res.status()}: ${res.url()}`);
    }
  }

  private reportProgress(phase: ScraperProgress["phase"], current: number, total: number, message: string, eventTitle?: string, lotTitle?: string): void {
    this.options.onProgress({ phase, current, total, message, eventTitle, lotTitle });
  }

  private addError(step: ScrapedError["step"], message: string, url?: string, selector?: string, itemId?: string): void {
    this.errors.push({
      step,
      message,
      url,
      selector,
      itemId,
      timestamp: new Date(),
      recoverable: step !== "fatal",
    });
    this.logger.error(`[${step}] ${message}`, { url, selector, itemId });
  }

  private buildResult(): ScrapedResult {
    return {
      events: this.events,
      lots: this.lots,
      stats: {
        eventsFound: this.events.length,
        eventsSaved: this.events.length, // Aproximado
        lotsFound: this.lots.length,
        lotsSaved: this.lots.length,
        errors: this.errors.length,
        durationMs: Date.now() - this.startTime,
      },
      errors: this.errors,
    };
  }

  private async cleanup(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
    await db.$disconnect();
  }
}

/** Função helper para rodar scraper */
export async function runUniversalScraper(
  siteId: string,
  options: ScraperRunOptions = {}
): Promise<ScrapedResult> {
  const engine = new UniversalScraperEngine(siteId, options);
  return engine.run();
}