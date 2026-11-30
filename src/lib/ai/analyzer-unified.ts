import { getEnv } from "@/lib/env";
import { EditalAnalysisResultSchema, ANALYSIS_PROMPT, type EditalAnalysisResult } from "./schema";
import { extractPdfText, truncateForModel } from "./pdf";

getEnv();

// ============================================
// TIPOS E CONFIGURAÇÃO
// ============================================

type LLMProvider = "anthropic" | "ollama" | "rule-based";

interface LLMConfig {
  provider: LLMProvider;
  model: string;
  baseUrl?: string;
  apiKey?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AnalyzeEditalInput {
  pdfPath: string;
  lotData: {
    title: string;
    minimum_bid: number;
    appraisal_value: number;
    discount_pct: number;
    asset_type: string;
    attributes: Record<string, unknown>;
    state: string;
    city: string;
  };
}

export interface AnalyzeEditalOutput {
  liens_and_debts: EditalAnalysisResult["liens_and_debts"];
  legal_status: EditalAnalysisResult["legal_status"];
  estimated_total_cost: number;
  model: string;
  tokens_in: number;
  tokens_out: number;
  provider: LLMProvider;
}

// Configuração por variáveis de ambiente
function getLLMConfig(): LLMConfig {
  const provider = (process.env.LLM_PROVIDER as LLMProvider) || "anthropic";

  switch (provider) {
    case "ollama":
      return {
        provider: "ollama",
        model: process.env.OLLAMA_MODEL || "llama3.1:8b",
        baseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
        temperature: 0.1,
        maxTokens: 2000,
      };
    case "rule-based":
      return {
        provider: "rule-based",
        model: "rule-based-v1",
        temperature: 0,
        maxTokens: 0,
      };
    case "anthropic":
    default:
      return {
        provider: "anthropic",
        model: process.env.AI_MODEL || "claude-3-haiku-20240307",
        apiKey: process.env.ANTHROPIC_API_KEY,
        temperature: 0.1,
        maxTokens: 2000,
      };
  }
}

// ============================================
// PROVEDORES LLM
// ============================================

/** Cliente Anthropic (existente) */
async function callAnthropic(config: LLMConfig, prompt: string): Promise<{ text: string; tokens_in: number; tokens_out: number }> {
  const Anthropic = (await import("@anthropic-ai/sdk")).default;
  const client = new Anthropic({ apiKey: config.apiKey });

  const response = await client.messages.create({
    model: config.model,
    max_tokens: config.maxTokens || 2000,
    temperature: config.temperature || 0.1,
    system: "Você é um advogado especialista em leilões brasileiros. Responda apenas com JSON válido.",
    messages: [{ role: "user", content: prompt }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Resposta inesperada da IA");

  return {
    text: content.text,
    tokens_in: response.usage?.input_tokens || 0,
    tokens_out: response.usage?.output_tokens || 0,
  };
}

/** Cliente Ollama (local, gratuito, privado) */
async function callOllama(config: LLMConfig, prompt: string): Promise<{ text: string; tokens_in: number; tokens_out: number }> {
  const baseUrl = config.baseUrl?.replace(/\/+$/, "") || "http://localhost:11434";

  const response = await fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: config.model,
      prompt,
      stream: false,
      options: {
        temperature: config.temperature || 0.1,
        num_predict: config.maxTokens || 2000,
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Ollama error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  return {
    text: data.response,
    tokens_in: data.prompt_eval_count || 0,
    tokens_out: data.eval_count || 0,
  };
}

/** Análise baseada em regras (zero dependência externa) */
async function callRuleBased(
  _config: LLMConfig,
  prompt: string
): Promise<{ text: string; tokens_in: number; tokens_out: number }> {
  // Extrai o texto do PDF do prompt (está entre "TEXTO DO EDITAL:" e "DADOS DO LOTE:")
  const pdfTextMatch = prompt.match(/TEXTO DO EDITAL:([\s\S]*?)DADOS DO LOTE:/);
  const pdfText = pdfTextMatch?.[1]?.trim() || "";

  // Extrai lance mínimo
  const bidMatch = prompt.match(/Lance mínimo: R\$ ([\d.,]+)/);
  const minimumBid = bidMatch ? parseFloat(bidMatch[1].replace(".", "").replace(",", ".")) : 0;

  // Extrai tipo de imóvel
  const typeMatch = prompt.match(/Tipo: ([^\n]+)/);
  const assetType = typeMatch?.[1]?.trim() || "";

  // Análise heurística do texto
  const result = analyzeWithRules(pdfText, minimumBid, assetType);

  return {
    text: JSON.stringify(result),
    tokens_in: 0,
    tokens_out: 0,
  };
}

/** Motor de regras para análise de editais */
function analyzeWithRules(
  text: string,
  minimumBid: number,
  assetType: string
): EditalAnalysisResult {
  const lowerText = text.toLowerCase();

  // --- 1. DÍVIDAS E ÔNUS ---
  let condominium = 0;
  let iptu = 0;
  const other: Array<{ description: string; amount: number }> = [];

  // Busca padrões de valores monetários associados a condomínio
  const condominiumPatterns = [
    /condom[íi]nio[^\d]*R?\$?\s*([\d.,]+)/gi,
    /taxa[^\d]*condom[íi]nio[^\d]*R?\$?\s*([\d.,]+)/gi,
    /débitos?[^\d]*condom[íi]nio[^\d]*R?\$?\s*([\d.,]+)/gi,
  ];

  for (const pattern of condominiumPatterns) {
    const matches = [...text.matchAll(pattern)];
    for (const match of matches) {
      const value = parseFloat(match[1].replace(".", "").replace(",", "."));
      if (value > condominium) condominium = value;
    }
  }

  // Busca IPTU
  const iptuPatterns = [
    /iptu[^\d]*R?\$?\s*([\d.,]+)/gi,
    /imposto[^\d]*predial[^\d]*R?\$?\s*([\d.,]+)/gi,
    /d[ée]bitos?[^\d]*iptu[^\d]*R?\$?\s*([\d.,]+)/gi,
  ];

  for (const pattern of iptuPatterns) {
    const matches = [...text.matchAll(pattern)];
    for (const match of matches) {
      const value = parseFloat(match[1].replace(".", "").replace(",", "."));
      if (value > iptu) iptu = value;
    }
  }

  // Busca outras dívidas genéricas
  const debtPatterns = [
    /(d[ée]bitos?|[ôo]nus|pendencias?)[^\d]*R?\$?\s*([\d.,]+)/gi,
    /valor[^\d]*total[^\d]*d[ée]bitos?[^\d]*R?\$?\s*([\d.,]+)/gi,
  ];

  for (const pattern of debtPatterns) {
    const matches = [...text.matchAll(pattern)];
    for (const match of matches) {
      const value = parseFloat(match[2]?.replace(".", "").replace(",", ".") || "0");
      if (value > 0 && value !== condominium && value !== iptu) {
        other.push({ description: "Débito identificado no edital", amount: value });
      }
    }
  }

  // Se não encontrou valores mas menciona dívidas, estima conservadoramente
  if ((condominium === 0 || iptu === 0) && /d[ée]bito|penden|[ôo]nus|inadimpl/.test(lowerText)) {
    if (condominium === 0) condominium = Math.round(minimumBid * 0.05); // 5% do lance
    if (iptu === 0) iptu = Math.round(minimumBid * 0.03); // 3% do lance
  }

  // --- 2. SITUAÇÃO JURÍDICA ---
  let occupancy: "free" | "occupied" | "unknown" = "unknown";

  if (/livre|desocupado|vago|entrega.*livre/.test(lowerText)) occupancy = "free";
  else if (/ocupado|inquilino|morador|posseiro|residente|habitado/.test(lowerText)) occupancy = "occupied";

  // Ações judiciais
  const lawsuits: Array<{ type: string; description: string; risk_level: "low" | "medium" | "high" }> = [];

  if (/ação|processo|judicial|litispend/.test(lowerText)) {
    lawsuits.push({
      type: "Ação judicial mencionada",
      description: "Edital menciona existência de processos judiciais relacionados ao imóvel",
      risk_level: "medium",
    });
  }

  if (/penhora|indisponibilidade|arresto|sequestro/.test(lowerText)) {
    lawsuits.push({
      type: "Restrição judicial",
      description: "Imóvel possui penhora, indisponibilidade ou outra restrição judicial",
      risk_level: "high",
    });
  }

  // Restrições
  const restrictions: string[] = [];
  if (/penhora/.test(lowerText)) restrictions.push("Penhora");
  if (/indisponibilidade/.test(lowerText)) restrictions.push("Indisponibilidade");
  if (/arresto/.test(lowerText)) restrictions.push("Arresto");
  if (/sequestro/.test(lowerText)) restrictions.push("Sequestro");
  if (/hipoteca/.test(lowerText)) restrictions.push("Hipoteca");
  if (/alienação fiduciária/.test(lowerText)) restrictions.push("Alienação fiduciária");

  // Regras de pagamento
  let down_payment_min_pct: number | undefined;
  let installments_max: number | undefined;
  let has_financing = false;

  const downPaymentMatch = text.match(/entrada[^\d]*(\d+)%/i);
  if (downPaymentMatch) down_payment_min_pct = parseInt(downPaymentMatch[1]);

  const installmentsMatch = text.match(/parcelas?[^\d]*(\d+)/i);
  if (installmentsMatch) installments_max = parseInt(installmentsMatch[1]);

  if (/financiamento|financiar|crédito imobiliário|SFH|FGTS/.test(lowerText)) {
    has_financing = true;
  }

  // --- 3. CUSTO TOTAL ESTIMADO ---
  const totalDebts = condominium + iptu + other.reduce((sum, d) => sum + d.amount, 0);
  const estimated_total_cost = minimumBid + totalDebts;

  // --- 4. RESUMO E RISCOS ---
  const risks: string[] = [];
  const recommendations: string[] = [];

  if (occupancy === "occupied") {
    risks.push("Imóvel ocupado - necessidade de ação de imissão de posse");
    recommendations.push("Consulte advogado para estimar tempo/custo de desocupação");
  } else if (occupancy === "unknown") {
    risks.push("Situação de ocupação não informada - risco de imóvel ocupado");
    recommendations.push("Agende visita ao imóvel antes do leilão");
  }

  if (condominium > 0 || iptu > 0 || other.length > 0) {
    risks.push(`Ônus estimados: R$ ${totalDebts.toLocaleString("pt-BR")} (condomínio: ${condominium}, IPTU: ${iptu})`);
    recommendations.push("Verifique certidão de ônus reais atualizada no cartório");
  }

  if (restrictions.length > 0) {
    risks.push(`Restrições: ${restrictions.join(", ")}`);
    recommendations.push("Solicite certidão negativa de débitos e ações ao cartório");
  }

  if (lawsuits.length > 0) {
    risks.push(`${lawsuits.length} ação(ões) judicial(is) mencionada(s)`);
  }

  if (!has_financing && minimumBid > 200000) {
    risks.push("Edital não menciona financiamento - pagamento à vista necessário");
    recommendations.push("Prepare comprovação de recursos para pagamento integral");
  }

  const summary = `Imóvel ${assetType.toLowerCase()} com lance mínimo de R$ ${minimumBid.toLocaleString(
    "pt-BR"
  )}. ${occupancy === "free" ? "Desocupado." : occupancy === "occupied" ? "Ocupado." : "Ocupação incerta."} ` +
    `${totalDebts > 0 ? `Ônus estimados em R$ ${totalDebts.toLocaleString("pt-BR")}.` : "Sem ônus aparentes."} ` +
    `${restrictions.length > 0 ? `Restrições: ${restrictions.join(", ")}.` : ""}`;

  return {
    liens_and_debts: { condominium, iptu, other },
    legal_status: {
      occupancy,
      lawsuits,
      restrictions,
      payment_rules: {
        down_payment_min_pct,
        installments_max,
        has_financing,
      },
    },
    estimated_total_cost,
    summary,
    key_risks: risks,
    recommendations,
  };
}

// ============================================
// FUNÇÃO PRINCIPAL UNIFICADA
// ============================================

/**
 * Analisa edital com fallback automático:
 * 1. Tenta provedor configurado (anthropic/ollama)
 * 2. Se falhar, cai para rule-based
 * 3. Rule-based nunca falha (zero dependência externa)
 */
export async function analyzeEdital(input: AnalyzeEditalInput): Promise<AnalyzeEditalOutput> {
  const config = getLLMConfig();

  // 1. Extrai texto do PDF
  const pdfResult = await extractPdfText(input.pdfPath);
  if (pdfResult.error) throw new Error(`PDF_ERROR: ${pdfResult.error}`);

  const pdfText = truncateForModel(pdfResult.text);

  // 2. Prepara prompt
  const prompt = ANALYSIS_PROMPT
    .replace("{PDF_TEXT}", pdfText)
    .replace("{LOT_TITLE}", input.lotData.title)
    .replace("{MINIMUM_BID}", input.lotData.minimum_bid.toLocaleString("pt-BR"))
    .replace("{ASSET_TYPE}", input.lotData.asset_type)
    .replace("{ATTRIBUTES_JSON}", JSON.stringify(input.lotData.attributes, null, 2));

  // 3. Tenta provedor principal
  let responseText: string;
  let tokens_in = 0;
  let tokens_out = 0;
  let providerUsed: LLMProvider = config.provider;

  try {
    switch (config.provider) {
      case "anthropic":
        if (!config.apiKey) throw new Error("ANTHROPIC_API_KEY não configurada");
        const anthropicResult = await callAnthropic(config, prompt);
        responseText = anthropicResult.text;
        tokens_in = anthropicResult.tokens_in;
        tokens_out = anthropicResult.tokens_out;
        break;

      case "ollama":
        const ollamaResult = await callOllama(config, prompt);
        responseText = ollamaResult.text;
        tokens_in = ollamaResult.tokens_in;
        tokens_out = ollamaResult.tokens_out;
        break;

      case "rule-based":
        const ruleResult = await callRuleBased(config, prompt);
        responseText = ruleResult.text;
        tokens_in = 0;
        tokens_out = 0;
        break;

      default:
        throw new Error(`Provedor desconhecido: ${config.provider}`);
    }
  } catch (error) {
    console.warn(`[${config.provider}] Falhou, usando fallback rule-based:`, error);
    providerUsed = "rule-based";
    const fallbackResult = await callRuleBased({ provider: "rule-based", model: "rule-based-v1" }, prompt);
    responseText = fallbackResult.text;
    tokens_in = 0;
    tokens_out = 0;
  }

  // 4. Parse e valida JSON
  let parsed: EditalAnalysisResult;
  try {
    parsed = EditalAnalysisResultSchema.parse(JSON.parse(responseText));
  } catch (parseError) {
    // Tenta reparar JSON
    const repaired = repairJson(responseText);
    try {
      parsed = EditalAnalysisResultSchema.parse(JSON.parse(repaired));
    } catch {
      console.error("Falha ao parsear JSON:", responseText);
      // Último recurso: rule-based direto
      const fallbackResult = await callRuleBased({ provider: "rule-based", model: "rule-based-v1" }, prompt);
      parsed = EditalAnalysisResultSchema.parse(JSON.parse(fallbackResult.text));
      providerUsed = "rule-based";
      tokens_in = 0;
      tokens_out = 0;
    }
  }

  // 5. Retorna resultado padronizado
  return {
    liens_and_debts: parsed.liens_and_debts,
    legal_status: parsed.legal_status,
    estimated_total_cost: parsed.estimated_total_cost,
    model: config.model,
    tokens_in,
    tokens_out,
    provider: providerUsed,
  };
}

/** Repara JSON malformado comum */
function repairJson(text: string): string {
  let cleaned = text.replace(/```json\n?|```\n?/g, "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned
    .replace(/,\s*}/g, "}")
    .replace(/,\s*]/g, "]")
    .replace(/'/g, '"')
    .replace(/(\w+):/g, '"$1":');
}

// ============================================
// UTILITÁRIOS
// ============================================

/** Verifica se Ollama está disponível */
export async function checkOllamaHealth(baseUrl?: string): Promise<boolean> {
  try {
    const url = (baseUrl || "http://localhost:11434").replace(/\/+$/, "");
    const response = await fetch(`${url}/api/tags`, { method: "GET", signal: AbortSignal.timeout(3000) });
    return response.ok;
  } catch {
    return false;
  }
}

/** Lista modelos disponíveis no Ollama */
export async function listOllamaModels(baseUrl?: string): Promise<string[]> {
  try {
    const url = (baseUrl || "http://localhost:11434").replace(/\/+$/, "");
    const response = await fetch(`${url}/api/tags`);
    if (!response.ok) return [];
    const data = await response.json();
    return data.models?.map((m: any) => m.name) || [];
  } catch {
    return [];
  }
}