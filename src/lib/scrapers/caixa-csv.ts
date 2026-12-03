// Caixa CSV Scraper - Based on GeneSeek approach
// Fetches official CSV from Caixa: https://venda-imoveis.caixa.gov.br/listaweb/Lista_imoveis_{estado}.csv
// Uses Playwright to establish session first (bypass bot protection), then fetches CSV

import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { chromium, Browser, Page, Download } from "playwright";
import { calculateOpportunityScore } from "@/lib/utils/scoring";
import { calculateViability, DEFAULT_COSTS } from "@/lib/utils/viability";
import { calculateDiscountPct } from "@/lib/utils";

// Caixa CSV endpoint pattern
const CAIXA_CSV_BASE_URL = "https://venda-imoveis.caixa.gov.br/listaweb/Lista_imoveis_";

// Brazilian state codes
const BRAZILIAN_STATES = [
  "ac", "al", "ap", "am", "ba", "ce", "df", "es", "go", "ma",
  "mt", "ms", "mg", "pa", "pb", "pr", "pe", "pi", "rj", "rn",
  "rs", "ro", "rr", "sc", "sp", "se", "to", "geral"
] as const;

type Estado = typeof BRAZILIAN_STATES[number];

// Known column patterns from Caixa CSV (from GeneSeek parser-config.ts)
const HEADER_PATTERNS: Record<string, RegExp> = {
  // Main identification
  "numero_imovel": /^(num|número|n[º°]\.?\s*)?imovel$/i,
  "matricula": /^matr[ií]cula$/i,
  "referencia": /^refer[eê]ncia$/i,
  "codigo": /^c[oó]digo$/i,

  // Location
  "estado": /^uf|estado$/i,
  "cidade": /^cidade|munic[ií]pio$/i,
  "bairro": /^bairro|distrito$/i,
  "endereco": /^endere[cç]o|logradouro$/i,
  "cep": /^cep$/i,

  // Property details
  "tipo_imovel": /^tipo|tipo_imovel|im[oó]vel$/i,
  "modalidade": /^modalidade|tipo_venda|venda$/i,
  "situacao": /^situa[cç][aã]o|ocupa[cç][aã]o$/i,
  "area_m2": /^[aá]rea|metragem|m[²2]$/i,
  "quartos": /^quartos?|dormit[oó]rios?$/i,
  "vagas": /^vagas?|garagens?$/i,
  "descricao": /^descri[cç][aã]o|observa[cç][aã]o$/i,

  // Financial
  "valor_avaliacao": /^valor\s*(?:de\s*)?avalia[cç][aã]o|avalia[cç][aã]o$/i,
  "valor_minimo": /^valor\s*m[ií]nimo|lance\s*m[ií]nimo|m[ií]nimo|^pre[cç]o$/i,
  "desconto": /^desconto|perc?_?desconto|%$/i,

  // Dates
  "data_leilao": /^data\s*(?:do\s*)?leil[ãa]o|leil[ãa]o$/i,
  "hora_leilao": /^hora\s*(?:do\s*)?leil[ãa]o$/i,

  // Links
  "link_detalhe": /^link|url|detalhe|acesso$/i,
  "link_edital": /^edital|pdf$/i,
  "imagem": /^imagem|foto|photo$/i,
};

// Default header mapping for common Caixa CSV columns
// Note: Using case-insensitive matching in parseCsvText, but keeping exact keys for reference
const DEFAULT_COLUMN_MAP: Record<string, string> = {
  "Número do Imóvel": "numero_imovel",
  "N° do Imóvel": "numero_imovel",
  "Nº do Imóvel": "numero_imovel",
  "N° do imóvel": "numero_imovel",  // lowercase variant from actual CSV
  "Matrícula": "matricula",
  "Referência": "referencia",
  "Código": "codigo",
  "UF": "estado",
  "Cidade": "cidade",
  "Bairro": "bairro",
  "Endereço": "endereco",
  "CEP": "cep",
  "Tipo": "tipo_imovel",
  "Tipo de Imóvel": "tipo_imovel",
  "Modalidade": "modalidade",
  "Modalidade de Venda": "modalidade",
  "Situação": "situacao",
  "Área (m²)": "area_m2",
  "Quartos": "quartos",
  "Vagas": "vagas",
  "Descrição": "descricao",
  "Valor de Avaliação": "valor_avaliacao",
  "Valor Mínimo": "valor_minimo",
  "Preço": "valor_minimo",
  "Desconto (%)": "desconto",
  "Desconto": "desconto",
  "Financiamento": "financiamento",
  "Data do Leilão": "data_leilao",
  "Hora do Leilão": "hora_leilao",
  "Link": "link_detalhe",
  "Link de Acesso": "link_detalhe",
  "Link de acesso": "link_detalhe",  // lowercase variant from actual CSV
  "Edital": "link_edital",
  "Imagem": "imagem",
};

interface ParsedCaixaLot {
  source_lot_ref: string;
  title: string;
  description?: string;
  appraisal_value: number;
  minimum_bid: number;
  state: string;
  city: string;
  neighborhood?: string;
  address?: string;
  auction_date: Date;
  auction_modality: "online" | "presencial" | "misto";
  edital_url?: string;
  edital_pdf_url?: string;
  image_url?: string;
  attributes: Record<string, unknown>;
  raw_payload: Record<string, unknown>;
}

interface CaixaCsvConfig {
  estado?: Estado;
  maxStates?: number;
  delayMs?: number;
  onlyActive?: boolean;
  headless?: boolean;
}

/**
 * Parse Brazilian currency string (e.g., "1.234,56" or "1234,56") to number
 */
function parseBrazilianCurrency(value: string): number {
  if (!value || typeof value !== "string") return 0;
  const cleaned = value.trim().replace(/\./g, "").replace(",", ".");
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * Parse Brazilian percentage string (e.g., "30,5%" or "30.5") to number
 */
function parsePercentage(value: string): number {
  if (!value || typeof value !== "string") return 0;
  const cleaned = value.trim().replace("%", "").replace(",", ".");
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * Parse Brazilian date (DD/MM/YYYY) to Date object
 */
function parseBrazilianDate(dateStr: string, timeStr?: string): Date {
  if (!dateStr) return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const match = dateStr.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
  if (!match) return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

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

/**
 * Map modalidade string to our enum
 */
function mapModalidade(value: string): "online" | "presencial" | "misto" {
  const v = value.toLowerCase();
  if (v.includes("online") || v.includes("eletrônic") || v.includes("eletronico")) return "online";
  if (v.includes("presencial") || v.includes("presencial")) return "presencial";
  if (v.includes("misto") || v.includes("híbrid") || v.includes("hibrid")) return "misto";
  return "online"; // default
}

/**
 * Map situacao/ocupacao to our format
 */
function mapSituacao(value: string): string {
  const v = value.toLowerCase();
  if (v.includes("livre") || v.includes("desocupad") || v.includes("vago")) return "free";
  if (v.includes("ocupad")) return "occupied";
  return "unknown";
}

/**
 * Parse CSV text with multiple encoding/delimiter combinations (GeneSeek approach)
 */
function parseCsvText(text: string): any[] | null {
  const delimiters = [";", ",", "\t"];

  for (const delimiter of delimiters) {
    try {
      const lines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
      if (lines.length < 2) continue;

      // Find header row (first row with >= 4 matched columns)
      let headerRowIndex = -1;
      let columnMap: Record<string, number> = {};

      for (let i = 0; i < Math.min(5, lines.length); i++) {
        const columns = lines[i].split(delimiter).map(c => c.trim().replace(/^"|"$/g, ""));
        const matched: Record<string, number> = {};

        columns.forEach((col, idx) => {
          // Check against DEFAULT_COLUMN_MAP first
          if (DEFAULT_COLUMN_MAP[col]) {
            matched[DEFAULT_COLUMN_MAP[col]] = idx;
          } else {
            // Check against HEADER_PATTERNS
            for (const [key, pattern] of Object.entries(HEADER_PATTERNS)) {
              if (pattern.test(col)) {
                matched[key] = idx;
                break;
              }
            }
          }
        });

        if (Object.keys(matched).length >= 4) {
          headerRowIndex = i;
          columnMap = matched;
          break;
        }
      }

      if (headerRowIndex === -1) continue;

      // Parse data rows
      const results: any[] = [];
      for (let i = headerRowIndex + 1; i < lines.length; i++) {
        const columns = lines[i].split(delimiter).map(c => c.trim().replace(/^"|"$/g, ""));
        if (columns.length < Object.keys(columnMap).length) continue;

        const row: Record<string, string> = {};
        for (const [key, idx] of Object.entries(columnMap)) {
          row[key] = columns[idx] || "";
        }
        results.push(row);
      }

      if (results.length > 0) {
        console.log(`[Caixa CSV] Parsed ${results.length} rows with delimiter='${delimiter}'`);
        return results;
      }
    } catch (error) {
      // Try next delimiter
      continue;
    }
  }

  return null;
}

/**
 * Fetch CSV using Playwright page (with established session/cookies)
 * Uses download event to capture CSV file (bypasses bot protection page)
 */
async function fetchCsvWithPlaywright(page: Page, csvUrl: string): Promise<string> {
  console.log(`  🌐 Baixando CSV de ${csvUrl}...`);

  // Set up download listener BEFORE triggering download
  const downloadPromise = page.waitForEvent('download', { timeout: 60000 });

  // Trigger download via JavaScript link click (bypasses page.goto download error)
  await page.evaluate((url) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = url.split('/').pop() || 'download.csv';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, csvUrl);

  // Wait for download to complete
  const download = await downloadPromise;
  console.log(`  📥 Download recebido: ${download.suggestedFilename()}`);

  // Read the downloaded file - try UTF-8 first, fallback to ISO-8859-1 (Latin-1) for Caixa CSVs
  const csvText = await download.createReadStream()
    .then((stream) => {
      return new Promise<string>((resolve, reject) => {
        const chunks: Buffer[] = [];
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('end', () => {
          const buffer = Buffer.concat(chunks);
          // Try UTF-8 first
          let text = buffer.toString('utf-8');
          // Check for encoding issues (replacement chars)
          if (text.includes('�') || text.includes('�')) {
            // Fallback to ISO-8859-1 (common for Brazilian gov CSVs)
            text = buffer.toString('latin1');
            console.log(`  📝 Detected ISO-8859-1 encoding, converted`);
          }
          resolve(text);
        });
        stream.on('error', reject);
      });
    });

  console.log(`  📄 CSV response length: ${csvText.length} chars`);
  console.log(`  📄 First 300 chars: ${csvText.substring(0, 300)}`);

  // Check if we got HTML instead of CSV (bot protection page)
  if (csvText.includes('<html') || csvText.includes('<HTML') || csvText.includes('302 Found') || csvText.includes('validate.perfdrive')) {
    throw new Error('Received HTML page instead of CSV (bot protection)');
  }

  return csvText;
}

/**
 * Validate URL with HEAD request (3s timeout)
 */
async function validateUrl(url: string | undefined): Promise<boolean> {
  if (!url) return false;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(url, { method: "HEAD", signal: controller.signal });
    clearTimeout(timeoutId);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Convert parsed CSV row to our ScrapedLot format
 */
async function mapCsvRowToLot(row: Record<string, string>, estado: string): Promise<ParsedCaixaLot | null> {
  try {
    // Source reference - prefer numero_imovel, fallback to matricula, then referencia
    const sourceRef = row.numero_imovel || row.matricula || row.referencia || row.codigo ||
      `CAIXA-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;

    // Financial values
    const appraisalValue = parseBrazilianCurrency(row.valor_avaliacao || "0");
    const minimumBid = parseBrazilianCurrency(row.valor_minimo || "0");

    // Skip if no valid financial data
    if (appraisalValue <= 0 || minimumBid <= 0) {
      return null;
    }

    // Location
    const state = (row.estado || estado).toUpperCase();
    const city = row.cidade || "";

    if (!city || !state) {
      return null;
    }

    // Auction date
    const auctionDate = parseBrazilianDate(row.data_leilao, row.hora_leilao);

    // Modalidade
    const modality = mapModalidade(row.modalidade || "online");

    // Title
    const tipoImovel = row.tipo_imovel || "Imóvel";
    const title = `${tipoImovel} - ${city}/${state}`;

    // Description
    const descriptionParts = [];
    if (row.descricao) descriptionParts.push(row.descricao);
    if (row.endereco) descriptionParts.push(`Endereço: ${row.endereco}`);
    if (row.bairro) descriptionParts.push(`Bairro: ${row.bairro}`);
    if (row.cep) descriptionParts.push(`CEP: ${row.cep}`);
    if (row.situacao) descriptionParts.push(`Situação: ${row.situacao}`);

    // Attributes
    const attributes: Record<string, unknown> = {};
    if (row.area_m2) attributes.area_m2 = parseFloat(row.area_m2.replace(",", "."));
    if (row.quartos) attributes.bedrooms = parseInt(row.quartos);
    if (row.vagas) attributes.parking_spaces = parseInt(row.vagas);
    if (row.tipo_imovel) attributes.property_type = row.tipo_imovel.toLowerCase();
    if (row.situacao) attributes.occupancy_status = mapSituacao(row.situacao);
    if (row.modalidade) attributes.auction_modality = row.modalidade;
    if (row.link_detalhe) attributes.sourceUrl = row.link_detalhe;
    if (row.link_edital) attributes.editalUrl = row.link_edital;
    if (row.imagem) attributes.imageUrl = row.imagem;
    attributes.numero_imovel = row.numero_imovel;
    attributes.matricula = row.matricula;

    // Validate URLs
    const sourceUrlValid = await validateUrl(row.link_detalhe);
    const editalUrlValid = await validateUrl(row.link_edital);
    attributes.sourceUrlValid = sourceUrlValid;
    attributes.editalUrlValid = editalUrlValid;

    // URLs
    const editalUrl = row.link_detalhe || row.link_edital;
    const editalPdfUrl = row.link_edital;
    const imageUrl = row.imagem;

    return {
      source_lot_ref: sourceRef,
      title,
      description: descriptionParts.join(" | ") || undefined,
      appraisal_value: appraisalValue,
      minimum_bid: minimumBid,
      state,
      city,
      neighborhood: row.bairro || undefined,
      address: row.endereco || undefined,
      auction_date: auctionDate,
      auction_modality: modality,
      edital_url: editalUrl || undefined,
      edital_pdf_url: editalPdfUrl || undefined,
      image_url: imageUrl || undefined,
      attributes,
      raw_payload: { csv_row: row },
    };
  } catch (error) {
    console.error("[Caixa CSV] Error mapping row:", error, row);
    return null;
  }
}

/**
 * Save lot to database with scoring and viability
 */
async function saveLot(lot: ParsedCaixaLot): Promise<boolean> {
  try {
    const discountPct = calculateDiscountPct(lot.appraisal_value, lot.minimum_bid);

    // Calculate opportunity score
    const isCapital = ["SAO PAULO", "RIO DE JANEIRO", "BRASILIA", "BELO HORIZONTE",
      "FORTALEZA", "SALVADOR", "RECIFE", "PORTO ALEGRE", "BELEM", "GOIANIA",
      "GUARULHOS", "CAMPO GRANDE", "SAO LUIS", "MANAUS", "CURITIBA"].includes(lot.city.toUpperCase());

    const scoreResult = calculateOpportunityScore({
      discountPct,
      assetType: "property",
      riskFactors: {
        occupied: lot.attributes.occupancy_status === "occupied",
        hasLiens: false, // CSV doesn't typically have this info
        auctionModality: lot.auction_modality,
        isCapital,
        condition: "unknown",
      }
    });

    // Prepare attributes with metadata
    const attrs: Record<string, unknown> = {
      ...lot.attributes,
      opportunity_score: scoreResult.score,
      opportunity_verdict: scoreResult.verdict,
      opportunity_breakdown: scoreResult.breakdown,
      opportunity_rationale: scoreResult.rationale,
    };

    // Upsert lot
    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: "caixa",
          source_lot_ref: lot.source_lot_ref,
        }
      },
    });

    const lotData = {
      source: "caixa",
      source_lot_ref: lot.source_lot_ref,
      asset_type: "property",
      title: lot.title,
      description: lot.description,
      appraisal_value: new Prisma.Decimal(lot.appraisal_value),
      minimum_bid: new Prisma.Decimal(lot.minimum_bid),
      discount_pct: new Prisma.Decimal(discountPct),
      state: lot.state,
      city: lot.city,
      neighborhood: lot.neighborhood,
      address: lot.address,
      auction_date: lot.auction_date,
      auction_modality: lot.auction_modality,
      edital_url: lot.edital_url,
      edital_pdf_url: lot.edital_pdf_url,
      image_url: lot.image_url,
      attributes: attrs as any,
      raw_payload: lot.raw_payload as any,
      opportunity_score: scoreResult.score,
    };

    let lotId: string;
    let isNewLot = false;

    if (existing) {
      await db.lot.update({
        where: {
          source_source_lot_ref: {
            source: "caixa",
            source_lot_ref: lot.source_lot_ref,
          }
        },
        data: {
          ...lotData,
          updated_at: new Date(),
        },
      });
      lotId = existing.lot_id;
    } else {
      const created = await db.lot.create({ data: lotData });
      lotId = created.lot_id;
      isNewLot = true;
    }

    // Create default viability if it doesn't exist
    if (lotId) {
      const existingViability = await db.lotViability.findUnique({ where: { lot_id: lotId } });
      if (!existingViability) {
        const viabilityResult = calculateViability({
          appraisalValue: lot.appraisal_value,
          desiredDiscountPct: 30,
        });
        await db.lotViability.create({
          data: {
            lot_id: lotId,
            name: "Moderado (padrão)",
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
      }
    }

    if (isNewLot) {
      console.log(`  ✅ Saved: ${lot.source_lot_ref} - ${lot.title.substring(0, 60)} (Score: ${scoreResult.score}, ${scoreResult.verdict})`);
    } else {
      console.log(`  🔄 Updated: ${lot.source_lot_ref} - ${lot.title.substring(0, 60)} (Score: ${scoreResult.score}, ${scoreResult.verdict})`);
    }

    return true;
  } catch (error) {
    console.error(`[Caixa CSV] Error saving lot ${lot.source_lot_ref}:`, error);
    return false;
  }
}

/**
 * Main scraper function - uses Playwright to establish session, then fetches CSV
 */
export async function runCaixaCsvScraper(config: CaixaCsvConfig = {}): Promise<{
  success: boolean;
  stats: {
    totalFound: number;
    totalSaved: number;
    totalErrors: number;
    statesProcessed: string[];
  };
  errors: Array<{ step: string; message: string; estado?: string }>;
}> {
  const result = {
    success: false,
    stats: {
      totalFound: 0,
      totalSaved: 0,
      totalErrors: 0,
      statesProcessed: [] as string[],
    },
    errors: [] as Array<{ step: string; message: string; estado?: string }>,
  };

  const estado = config.estado || "geral";
  const maxStates = config.maxStates || 1;
  const delayMs = config.delayMs || 3000;
  const onlyActive = config.onlyActive !== false;
  const headless = config.headless !== false;

  // Determine which states to process
  let statesToProcess: Estado[];
  if (estado === "geral") {
    // Use "geral" CSV which has all states, or process all individually
    statesToProcess = ["geral"];
  } else if (BRAZILIAN_STATES.includes(estado)) {
    statesToProcess = [estado];
  } else {
    result.errors.push({ step: "config", message: `Invalid estado: ${estado}` });
    return result;
  }

  console.log(`🚀 Iniciando scraper Caixa CSV (com Playwright)...`);
  console.log(`📍 Estados: ${statesToProcess.join(", ")}`);
  console.log(`⏱️  Delay: ${delayMs}ms`);
  console.log(`📋 Apenas ativos: ${onlyActive ? "Sim" : "Não"}`);
  console.log(`🖥️  Headless: ${headless ? "Sim" : "Não"}`);

  let browser: Browser | null = null;

  try {
    // Launch browser - use minimal args like working test
    browser = await chromium.launch({
      headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
      ]
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      viewport: { width: 1920, height: 1080 },
      locale: 'pt-BR',
      acceptDownloads: true,
    });

    // Stealth
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      (window as any).chrome = { runtime: {} };
    });

    const page = await context.newPage();

    // First, visit the main site to establish session and bypass bot protection
    console.log('\n🔐 Acessando site da Caixa para estabelecer sessão...');
    await page.goto('https://venda-imoveis.caixa.gov.br/', {
      waitUntil: 'domcontentloaded',
      timeout: 120000
    });
    await page.waitForTimeout(10000); // Wait for bot protection to clear (test script used 10s)

    // Check if we got past bot protection
    const content = await page.content();
    if (content.includes('validate.perfdrive.com') || content.includes('302 Found')) {
      console.log('  ⚠️ Bot protection detected, waiting longer...');
      await page.waitForTimeout(20000);
    }

    console.log('  ✅ Sessão estabelecida');

    for (const state of statesToProcess.slice(0, maxStates)) {
      try {
        console.log(`\n📥 Baixando CSV para ${state.toUpperCase()}...`);

        const csvUrl = `${CAIXA_CSV_BASE_URL}${state}.csv`;

        // Fetch CSV using Playwright (with session cookies) - with retry
        let csvText = "";
        let retries = 3;
        while (retries > 0) {
          try {
            csvText = await fetchCsvWithPlaywright(page, csvUrl);
            break;
          } catch (error) {
            retries--;
            if (retries === 0) throw error;
            console.log(`  ⚠️ Tentativa falhou, tentando novamente... (${retries} restantes)`);
            await new Promise(r => setTimeout(r, 2000));
          }
        }

        if (!csvText) {
          console.log(`  ⚠️ Falha ao obter CSV para ${state.toUpperCase()}`);
          continue;
        }

        // Parse CSV
        const rows = parseCsvText(csvText);

        if (!rows || rows.length === 0) {
          console.log(`  ⚠️ Nenhum dado encontrado para ${state.toUpperCase()}`);
          continue;
        }

        console.log(`  📊 ${rows.length} linhas encontradas, processando...`);

        let savedCount = 0;
        let errorCount = 0;

        let skippedCount = 0;
        for (const row of rows) {
          try {
            const lot = await mapCsvRowToLot(row, state);

            if (!lot) {
              continue; // Skip invalid rows
            }

            // Filter by auction date if onlyActive
            if (onlyActive && lot.auction_date < new Date()) {
              skippedCount++;
              continue;
            }

            result.stats.totalFound++;

            const saved = await saveLot(lot);
            if (saved) {
              savedCount++;
              result.stats.totalSaved++;
            } else {
              errorCount++;
              result.stats.totalErrors++;
            }

            // Small delay between saves to avoid overwhelming DB
            await new Promise(r => setTimeout(r, 50));
          } catch (error) {
            errorCount++;
            result.stats.totalErrors++;
            result.errors.push({
              step: "process_row",
              message: String(error),
              estado: state,
            });
          }
        }

        console.log(`  ✅ ${state.toUpperCase()}: ${savedCount} salvos, ${errorCount} erros de ${rows.length} linhas`);
        result.stats.statesProcessed.push(state.toUpperCase());

        // Delay between states
        if (statesToProcess.length > 1) {
          await new Promise(r => setTimeout(r, delayMs));
        }
      } catch (error) {
        console.error(`  💥 Erro ao processar ${state.toUpperCase()}:`, error);
        result.errors.push({
          step: "fetch_state",
          message: String(error),
          estado: state,
        });
        result.stats.totalErrors++;
      }
    }

    result.success = result.stats.totalSaved > 0 || result.stats.totalFound > 0;

    console.log(`\n✅ Scraper Caixa CSV concluído!`);
    console.log(`   Estados processados: ${result.stats.statesProcessed.join(", ") || "nenhum"}`);
    console.log(`   Total encontrados: ${result.stats.totalFound}`);
    console.log(`   Total salvos: ${result.stats.totalSaved}`);
    console.log(`   Erros: ${result.stats.totalErrors}`);

  } catch (error) {
    console.error('💥 Erro fatal no scraper Caixa CSV:', error);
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

// Default config
export const defaultCaixaCsvConfig: CaixaCsvConfig = {
  estado: "geral",
  maxStates: 1,
  delayMs: 3000,
  onlyActive: true,
  headless: true,
};