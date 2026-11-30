/**
 * FASE 1: Nota de Oportunidade (Opportunity Score)
 * Fórmula determinística 0-100 baseada em:
 * - Desconto (peso 40%)
 * - Liquidez do ativo (peso 30%)
 * - Fatores de risco (peso 30%)
 *
 * Sem LLM - cálculo puro e transparente
 */

export interface OpportunityScoreInput {
  /** Percentual de desconto (0-100) */
  discountPct: number;
  /** Tipo de ativo: 'property' | 'vehicle' */
  assetType: "property" | "vehicle";
  /** Fatores de risco opcionais */
  riskFactors?: {
    /** Imóvel ocupado? */
    occupied?: boolean;
    /** Tem ônus/dívidas conhecidos? */
    hasLiens?: boolean;
    /** Ano do veículo (para depreciação) */
    vehicleYear?: number;
    /** Quilometragem do veículo */
    mileage?: number;
    /** Estado de conservação */
    condition?: "good" | "fair" | "poor" | "unknown";
    /** Modalidade do leilão */
    auctionModality?: "online" | "presencial" | "misto";
    /** Localização - capital vs interior */
    isCapital?: boolean;
  };
}

export interface OpportunityScoreResult {
  score: number; // 0-100
  verdict: "recommend" | "caution" | "avoid";
  breakdown: {
    discountScore: number;      // 0-40
    liquidityScore: number;     // 0-30
    riskScore: number;          // 0-30
  };
  rationale: string[];
}

/**
 * Calcula a nota de oportunidade de forma determinística
 *
 * Fórmula:
 * - Desconto (40%): Quanto maior o desconto, melhor (até 70%)
 * - Liquidez (30%): Imóveis em capitais = alta, veículos recentes = alta
 * - Risco (30%): Ocupado, ônus, estado ruim, leilão presencial = penaliza
 */
export function calculateOpportunityScore(input: OpportunityScoreInput): OpportunityScoreResult {
  const { discountPct, assetType, riskFactors = {} } = input;

  const rationale: string[] = [];

  // ========== 1. SCORE DE DESCONTO (0-40 pontos) ==========
  // Curva: 0% desconto = 0pts, 30% = 20pts, 50% = 35pts, 70%+ = 40pts
  let discountScore: number;
  if (discountPct <= 0) {
    discountScore = 0;
    rationale.push("Sem desconto sobre a avaliação");
  } else if (discountPct >= 70) {
    discountScore = 40;
    rationale.push(`Desconto excelente de ${discountPct.toFixed(1)}%`);
  } else if (discountPct >= 50) {
    discountScore = 30 + ((discountPct - 50) / 20) * 10; // 30-40
    rationale.push(`Desconto muito bom de ${discountPct.toFixed(1)}%`);
  } else if (discountPct >= 30) {
    discountScore = 15 + ((discountPct - 30) / 20) * 15; // 15-30
    rationale.push(`Desconto bom de ${discountPct.toFixed(1)}%`);
  } else if (discountPct >= 10) {
    discountScore = (discountPct / 10) * 15; // 0-15
    rationale.push(`Desconto moderado de ${discountPct.toFixed(1)}%`);
  } else {
    discountScore = discountPct * 1.5; // 0-15
    rationale.push(`Desconto baixo de ${discountPct.toFixed(1)}%`);
  }
  discountScore = Math.min(40, Math.max(0, discountScore));

  // ========== 2. SCORE DE LIQUIDEZ (0-30 pontos) ==========
  let liquidityScore = 15; // Base neutra

  if (assetType === "property") {
    // Imóveis: capital = +10, interior = 0, imóvel comercial = -5
    if (riskFactors.isCapital) {
      liquidityScore += 10;
      rationale.push("Imóvel em capital (alta liquidez)");
    } else {
      rationale.push("Imóvel em região metropolitana/interior");
    }

    // Tipo de imóvel (se disponível nos attributes)
    // Residencial = mais líquido que comercial/industrial
  } else {
    // Veículos: ano recente = mais líquido
    const currentYear = new Date().getFullYear();
    const vehicleYear = riskFactors.vehicleYear || currentYear - 10;
    const age = currentYear - vehicleYear;

    if (age <= 3) {
      liquidityScore += 10;
      rationale.push(`Veículo novo (${age} anos) - alta liquidez`);
    } else if (age <= 7) {
      liquidityScore += 5;
      rationale.push(`Veículo seminovo (${age} anos) - boa liquidez`);
    } else if (age <= 15) {
      liquidityScore += 0;
      rationale.push(`Veículo usado (${age} anos) - liquidez moderada`);
    } else {
      liquidityScore -= 10;
      rationale.push(`Veículo antigo (${age} anos) - baixa liquidez`);
    }

    // Quilometragem
    const mileage = riskFactors.mileage || 0;
    if (mileage > 0) {
      const kmPerYear = mileage / Math.max(1, age);
      if (kmPerYear <= 15000) {
        liquidityScore += 5;
        rationale.push("Quilometragem baixa para a idade");
      } else if (kmPerYear >= 30000) {
        liquidityScore -= 5;
        rationale.push("Quilometragem alta para a idade");
      }
    }
  }

  liquidityScore = Math.min(30, Math.max(0, liquidityScore));

  // ========== 3. SCORE DE RISCO (0-30 pontos, invertido: menos risco = mais pontos) ==========
  // Começa com 30 (sem risco) e subtrai penalidades
  let riskScore = 30;

  // Imóvel ocupado
  if (riskFactors.occupied) {
    riskScore -= 15;
    rationale.push("Imóvel ocupado (risco de desocupação)");
  }

  // Ônus/dívidas conhecidos
  if (riskFactors.hasLiens) {
    riskScore -= 10;
    rationale.push("Ônus ou dívidas identificados no imóvel");
  }

  // Estado de conservação
  if (riskFactors.condition) {
    switch (riskFactors.condition) {
      case "poor":
        riskScore -= 10;
        rationale.push("Estado de conservação ruim");
        break;
      case "fair":
        riskScore -= 5;
        rationale.push("Estado de conservação regular");
        break;
      case "good":
        riskScore += 0;
        rationale.push("Estado de conservação bom");
        break;
      default:
        // unknown - sem penalidade nem bônus
        break;
    }
  }

  // Modalidade do leilão
  if (riskFactors.auctionModality === "presencial") {
    riskScore -= 5;
    rationale.push("Leilão presencial (menor alcance, menos lances)");
  } else if (riskFactors.auctionModality === "misto") {
    riskScore -= 2;
    rationale.push("Leilão misto (complexidade adicional)");
  }

  // Veículos muito antigos = risco extra
  if (assetType === "vehicle" && riskFactors.vehicleYear) {
    const currentYear = new Date().getFullYear();
    const age = currentYear - riskFactors.vehicleYear;
    if (age > 20) {
      riskScore -= 5;
      rationale.push("Veículo muito antigo (risco de documentação/peças)");
    }
  }

  riskScore = Math.min(30, Math.max(0, riskScore));

  // ========== SCORE FINAL ==========
  const totalScore = Math.round(discountScore + liquidityScore + riskScore);
  const clampedScore = Math.max(0, Math.min(100, totalScore));

  // Veredito baseado no score
  let verdict: "recommend" | "caution" | "avoid";
  if (clampedScore >= 70) {
    verdict = "recommend";
  } else if (clampedScore >= 40) {
    verdict = "caution";
  } else {
    verdict = "avoid";
  }

  return {
    score: clampedScore,
    verdict,
    breakdown: {
      discountScore: Math.round(discountScore),
      liquidityScore: Math.round(liquidityScore),
      riskScore: Math.round(riskScore),
    },
    rationale,
  };
}

/**
 * Versão simplificada para uso rápido (apenas desconto + tipo)
 */
export function calculateQuickOpportunityScore(
  discountPct: number,
  assetType: "property" | "vehicle",
  isCapital: boolean = false
): OpportunityScoreResult {
  return calculateOpportunityScore({
    discountPct,
    assetType,
    riskFactors: { isCapital },
  });
}

/**
 * Determina o veredito a partir do score
 */
export function getVerdictFromScore(score: number): "recommend" | "caution" | "avoid" {
  if (score >= 70) return "recommend";
  if (score >= 40) return "caution";
  return "avoid";
}

/**
 * Gera texto explicativo da nota
 */
export function generateScoreRationale(result: OpportunityScoreResult): string {
  const { breakdown, rationale } = result;
  const parts = [
    `Desconto: ${breakdown.discountScore}/40`,
    `Liquidez: ${breakdown.liquidityScore}/30`,
    `Risco: ${breakdown.riskScore}/30`,
  ];

  if (rationale.length > 0) {
    parts.push("Detalhes: " + rationale.join("; "));
  }

  return parts.join(" | ");
}