/**
 * Universal Scraper Types
 * Tipos compartilhados para todos os scrapers
 */

// ============================================
// CONFIGURAÇÃO DE SITE (JSON-driven)
// ============================================

export interface SiteConfig {
  /** Identificador único do site */
  id: string;
  /** Nome amigável */
  name: string;
  /** URL base */
  baseUrl: string;
  /** Origem dos dados para o banco */
  source: string;
  /** Configuração de autenticação */
  auth?: AuthConfig;
  /** Como descobrir URLs de listagem */
  discovery: DiscoveryConfig;
  /** Como extrair lista de itens */
  listing: ListingConfig;
  /** Como extrair detalhes de cada item */
  detail: DetailConfig;
  /** Configuração de imagens */
  images?: ImageConfig;
  /** Rate limiting */
  rateLimit?: RateLimitConfig;
  /** Headers customizados */
  headers?: Record<string, string>;
  /** Cookies iniciais */
  cookies?: CookieConfig[];
  /** Seletores/estratégias de fallback */
  fallback?: FallbackConfig;
}

export interface AuthConfig {
  type: "none" | "cookies" | "login_form" | "oauth" | "header";
  loginUrl?: string;
  usernameSelector?: string;
  passwordSelector?: string;
  submitSelector?: string;
  headerName?: string;
  headerValue?: string;
  cookieNames?: string[];
  envVars?: string[]; // Nomes das env vars com credenciais
}

export interface DiscoveryConfig {
  /** Estratégia: "sitemap" | "pagination" | "api" | "calendar" | "custom" */
  strategy: "sitemap" | "pagination" | "api" | "calendar" | "custom";
  /** URL inicial */
  startUrls: string[];
  /** Para paginação */
  pagination?: PaginationConfig;
  /** Para API */
  api?: ApiDiscoveryConfig;
  /** Para calendário */
  calendar?: CalendarConfig;
  /** Seletor customizado (para strategy: "custom") */
  customSelector?: string;
  /** Max páginas a descobrir */
  maxPages?: number;
}

export interface PaginationConfig {
  type: "query_param" | "path" | "ajax" | "scroll" | "next_button";
  paramName?: string; // ex: "page", "pagina"
  startValue?: number;
  maxPages?: number;
  /** Seletor do botão "próxima" (para next_button) */
  nextButtonSelector?: string;
  /** Seletor do container de itens (para scroll) */
  containerSelector?: string;
  /** URL pattern para path-based */
  urlPattern?: string; // ex: "/leiloes/page/{page}"
}

export interface ApiDiscoveryConfig {
  /** Endpoint da API */
  endpoint: string;
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  bodyTemplate?: Record<string, unknown>;
  /** Caminho para array de itens na resposta */
  itemsPath: string; // ex: "data.events", "results"
  /** Caminho para próxima página/cursor */
  nextPagePath?: string;
  /** Parâmetro de página no body/query */
  pageParam?: string;
}

export interface CalendarConfig {
  /** URL do calendário/agenda */
  calendarUrl: string;
  /** Seletor dos dias com eventos */
  daySelector: string;
  /** Atributo com data */
  dateAttribute: string;
  /** URL pattern para detalhes do dia */
  detailUrlPattern: string;
}

export interface ListingConfig {
  /** Seletor do container de cada item na lista */
  itemSelector: string;
  /** Campos a extrair na listagem (rápido, sem ir no detalhe) */
  fields: ListingFieldConfig[];
  /** Se deve ir no detalhe de cada item */
  goToDetail: boolean;
  /** Delay entre itens (ms) */
  detailDelayMs?: number;
}

export interface ListingFieldConfig {
  /** Nome do campo no resultado */
  name: string;
  /** Seletor CSS relativo ao item */
  selector?: string;
  /** Atributo a extrair (text, href, src, innerHTML, data-*) */
  attribute?: "text" | "href" | "src" | "innerHTML" | string;
  /** Regex para extrair valor */
  regex?: string;
  /** Transformação */
  transform?: "number" | "date" | "currency" | "trim" | "lowercase";
  /** Valor padrão se não encontrar */
  default?: unknown;
  /** Campo obrigatório */
  required?: boolean;
}

export interface DetailConfig {
  /** Seletor do container principal */
  containerSelector?: string;
  /** Campos a extrair na página de detalhe */
  fields: DetailFieldConfig[];
  /** Estratégia para encontrar lotes dentro do evento */
  lots?: LotsExtractionConfig;
  /** Aguardar seletor antes de extrair */
  waitForSelector?: string;
  /** Timeout (ms) */
  timeout?: number;
}

export interface DetailFieldConfig extends ListingFieldConfig {
  /** Seletor alternativo se o primeiro falhar */
  fallbackSelector?: string;
  /** Múltiplos valores (array) */
  multiple?: boolean;
  /** Contexto: extrair de dentro de outro seletor */
  contextSelector?: string;
}

export interface LotsExtractionConfig {
  /** Estratégia: "dom" | "api" | "json_ld" | "table" | "text_pattern" */
  strategy: "dom" | "api" | "json_ld" | "table" | "text_pattern";
  /** Seletor do container de lotes */
  containerSelector?: string;
  /** Seletor de cada lote */
  itemSelector?: string;
  /** Configuração de campos do lote */
  fields: ListingFieldConfig[];
  /** Para estratégia "api" */
  api?: {
    endpoint: string;
    method?: "GET" | "POST";
    headers?: Record<string, string>;
    bodyTemplate?: Record<string, unknown>;
    itemsPath: string;
  };
  /** Para estratégia "table" */
  table?: {
    headerRowSelector: string;
    rowSelector: string;
    columnMapping: Record<string, string>; // campo -> índice/nome coluna
  };
}

export interface ImageConfig {
  /** Pasta de cache local */
  cacheDir?: string;
  /** Max tamanho (bytes) */
  maxSizeBytes?: number;
  /** Formatos permitidos */
  allowedFormats?: string[];
  /** Download paralelo */
  parallelDownloads?: number;
  /** Timeout por imagem (ms) */
  timeoutMs?: number;
  /** Placeholder se falhar */
  placeholderUrl?: string;
  /** Otimizar (redimensionar) */
  optimize?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    format?: "webp" | "jpeg" | "png";
  };
}

export interface RateLimitConfig {
  /** Requisições por janela */
  requestsPerWindow: number;
  /** Janela em ms */
  windowMs: number;
  /** Delay entre requisições (ms) */
  delayMs?: number;
  /** Domínios separados */
  perDomain?: boolean;
}

export interface CookieConfig {
  name: string;
  value: string;
  domain: string;
  path?: string;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
}

export interface FallbackConfig {
  /** Seletores alternativos para listagem */
  listingSelectors?: string[];
  /** Seletores alternativos para detalhe */
  detailSelectors?: string[];
  /** URLs alternativas */
  alternativeUrls?: string[];
  /** User agents para rotacionar */
  userAgents?: string[];
}

// ============================================
// DADOS EXTRAÍDOS
// ============================================

export interface ScrapedEvent {
  /** ID único do evento no site original */
  externalId: string;
  /** Título do evento */
  title: string;
  /** URL da página do evento */
  url: string;
  /** Imagem de capa */
  imageUrl?: string;
  /** Status: "ativo" | "encerrado" | "cancelado" | "agendado" */
  status?: string;
  /** Tipo: "judicial" | "extrajudicial" | "venda_direta" | "online" | "presencial" */
  type?: string;
  /** Data do primeiro leilão */
  auctionDate?: Date;
  /** Data do segundo leilão */
  secondAuctionDate?: Date;
  /** Hora do leilão */
  auctionTime?: string;
  /** Modalidade */
  modality?: string;
  /** Comitente/organizador */
  organizer?: string;
  /** Logo do comitente */
  organizerLogo?: string;
  /** Código do evento */
  code?: string;
  /** Segmento/categoria */
  segment?: string;
  /** Estado/UF */
  state?: string;
  /** Cidade */
  city?: string;
  /** Endereço completo */
  address?: string;
  /** Bairro */
  neighborhood?: string;
  /** CEP */
  zipCode?: string;
  /** Quantidade de lotes */
  lotCount?: number;
  /** Dados brutos para debug */
  rawData?: Record<string, unknown>;
  /** Lotes (se extraídos junto) */
  lots?: ScrapedLot[];
}

export interface ScrapedLot {
  /** ID único do lote no site original */
  externalId: string;
  /** ID do evento pai */
  eventExternalId: string;
  /** Número/identificador do lote */
  lotNumber: string;
  /** Título/descrição curta */
  title: string;
  /** Descrição completa */
  description?: string;
  /** Imagem do lote */
  imageUrl?: string;
  /** Valor de avaliação */
  appraisalValue?: number;
  /** Lance mínimo */
  minimumBid?: number;
  /** Lance atual */
  currentBid?: number;
  /** Desconto % */
  discountPct?: number;
  /** Estado */
  state?: string;
  /** Cidade */
  city?: string;
  /** Bairro */
  neighborhood?: string;
  /** Endereço */
  address?: string;
  /** Categoria: "imoveis" | "veiculos" | "eletronicos" | "joias" | "relogios" | "moveis" | "esportes" | "outros" */
  category?: string;
  /** Tipo de ativo para o banco */
  assetType?: "property" | "vehicle" | "electronics" | "jewelry" | "watches" | "furniture" | "sports" | "other";
  /** Modalidade do leilão */
  modality?: string;
  /** Data do leilão */
  auctionDate?: Date;
  /** URL do edital/PDF */
  editalUrl?: string;
  /** Atributos específicos (área, quartos, marca, modelo, ano, etc.) */
  attributes?: Record<string, unknown>;
  /** Dados brutos para debug */
  rawData?: Record<string, unknown>;
}

export interface ScrapedResult {
  events: ScrapedEvent[];
  lots: ScrapedLot[];
  stats: {
    eventsFound: number;
    eventsSaved: number;
    lotsFound: number;
    lotsSaved: number;
    errors: number;
    durationMs: number;
  };
  errors: ScrapedError[];
}

export interface ScrapedError {
  step: "discovery" | "listing" | "detail" | "lots" | "images" | "save" | "auth" | "fatal";
  message: string;
  url?: string;
  selector?: string;
  itemId?: string;
  timestamp: Date;
  recoverable: boolean;
}

// ============================================
// OPÇÕES DE EXECUÇÃO
// ============================================

export interface ScraperRunOptions {
  /** Config do site (ou ID para carregar do JSON) - opcional se passado no construtor */
  site?: string | SiteConfig;
  /** Máximo de eventos para processar */
  maxEvents?: number;
  /** Máximo de lotes por evento */
  maxLotsPerEvent?: number;
  /** Filtrar por estado */
  state?: string;
  /** Filtrar por categorias */
  categories?: string[];
  /** Apenas eventos ativos */
  onlyActive?: boolean;
  /** Pular descoberta, usar URLs fornecidas */
  eventUrls?: string[];
  /** Headless mode */
  headless?: boolean;
  /** Timeout global (ms) */
  timeoutMs?: number;
  /** Salvar no banco */
  persist?: boolean;
  /** Callback de progresso */
  onProgress?: (progress: ScraperProgress) => void;
  /** Logger customizado */
  logger?: Logger;
}

export interface ScraperProgress {
  phase: "init" | "auth" | "discovery" | "listing" | "detail" | "lots" | "images" | "save" | "complete" | "error";
  current: number;
  total: number;
  message: string;
  eventTitle?: string;
  lotTitle?: string;
}

export interface Logger {
  info: (msg: string, meta?: Record<string, unknown>) => void;
  warn: (msg: string, meta?: Record<string, unknown>) => void;
  error: (msg: string, meta?: Record<string, unknown>) => void;
  debug: (msg: string, meta?: Record<string, unknown>) => void;
}

// ============================================
// RESULTADO DO MOTOR
// ============================================

export interface EngineContext {
  browser: import("playwright").Browser;
  page: import("playwright").Page;
  config: SiteConfig;
  options: ScraperRunOptions;
  startTime: number;
  cookies: Map<string, string>;
  requestCount: number;
  lastRequestTime: number;
}