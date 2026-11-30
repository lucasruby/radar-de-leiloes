import { z } from "zod";

// Schema para a resposta estruturada do LLM
export const LiensAndDebtsSchema = z.object({
  condominium: z.number().default(0).describe("Dívida de condomínio em reais"),
  iptu: z.number().default(0).describe("Dívida de IPTU em reais"),
  other: z.array(z.object({
    description: z.string(),
    amount: z.number(),
  })).default([]).describe("Outras dívidas/ônus"),
});

export const LegalStatusSchema = z.object({
  occupancy: z.enum(["free", "occupied", "unknown"]).describe("Situação de ocupação"),
  lawsuits: z.array(z.object({
    type: z.string(),
    description: z.string(),
    risk_level: z.enum(["low", "medium", "high"]),
  })).default([]).describe("Ações judiciais em andamento"),
  restrictions: z.array(z.string()).default([]).describe("Restrições (penhora, indisponibilidade, etc.)"),
  payment_rules: z.object({
    down_payment_min_pct: z.number().optional().describe("% mínimo de entrada"),
    installments_max: z.number().optional().describe("Máximo de parcelas"),
    has_financing: z.boolean().default(false).describe("Permite financiamento"),
  }).optional().describe("Regras de pagamento do edital"),
});

export const EditalAnalysisResultSchema = z.object({
  liens_and_debts: LiensAndDebtsSchema,
  legal_status: LegalStatusSchema,
  estimated_total_cost: z.number().describe("Custo total estimado (lance mínimo + ônus)"),
  summary: z.string().describe("Resumo executivo da análise"),
  key_risks: z.array(z.string()).default([]).describe("Principais riscos identificados"),
  recommendations: z.array(z.string()).default([]).describe("Recomendações para o comprador"),
});

export type LiensAndDebts = z.infer<typeof LiensAndDebtsSchema>;
export type LegalStatus = z.infer<typeof LegalStatusSchema>;
export type EditalAnalysisResult = z.infer<typeof EditalAnalysisResultSchema>;

// Prompt template
export const ANALYSIS_PROMPT = `Você é um advogado especialista em leilões judiciais e extrajudiciais no Brasil. Analise o texto do edital abaixo e extraia informações estruturadas.

REGRAS IMPORTANTES:
1. Responda APENAS com JSON válido, sem markdown, sem explicações adicionais.
2. Se uma informação não estiver no texto, use valores padrão (0 para números, arrays vazios, "unknown" para enum).
3. Valores monetários em REAIS (números, não strings).
4. Seja conservador: se houver dúvida sobre ocupação, assuma "occupied". Se houver dúvida sobre dívidas, inclua estimativa conservadora.

CAMPOS A EXTRAIR:
- liens_and_debts: { condominium (number), iptu (number), other: [{description, amount}] }
- legal_status: { occupancy: "free"|"occupied"|"unknown", lawsuits: [{type, description, risk_level}], restrictions: [], payment_rules: {down_payment_min_pct, installments_max, has_financing} }
- estimated_total_cost: number (lance mínimo + soma dos ônus estimados)
- summary: string (resumo executivo 2-3 frases)
- key_risks: string[] (principais riscos)
- recommendations: string[] (recomendações práticas)

TEXTO DO EDITAL:
{PDF_TEXT}

DADOS DO LOTE:
- Título: {LOT_TITLE}
- Lance mínimo: R$ {MINIMUM_BID}
- Tipo: {ASSET_TYPE}
- Atributos: {ATTRIBUTES_JSON}

JSON DE RESPOSTA:`;