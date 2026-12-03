/**
 * FASE 2: Calculadora de Viabilidade (Lance Justo)
 * Calcula lance máximo, custo total, ROI e break-even
 * Fórmula determinística baseada em:
 * - Valor de avaliação
 * - Desconto desejado
 * - Custos extras (ITBI, registro, condomínio, IPTU, comissão, reforma)
 *
 * Sem LLM - cálculo puro e transparente
 */

export interface ViabilityInput {
  /** Valor de avaliação do imóvel/veículo */
  appraisalValue: number;
  /** Percentual de desconto desejado (0-100) */
  desiredDiscountPct: number;
  /** Custos extras opcionais (se não informados, usa defaults) */
  extraCosts?: {
    /** ITBI em valor absoluto (R$) ou percentual se < 1 */
    itbi?: number;
    /** Custo de registro/cartório (R$) */
    registro?: number;
    /** Dívida de condomínio atrasado (R$) */
    condominio?: number;
    /** Dívida de IPTU atrasado (R$) */
    iptu?: number;
    /** Comissão do leiloeiro em valor absoluto (R$) ou percentual se < 1 */
    commission?: number;
    /** Estimativa de reforma (R$) */
    renovation?: number;
  };
  /** Aluguel mensal estimado (para ROI de imóvel para renda) */
  monthly_rent?: number;
  /** Valor estimado de revenda (para ROI de veículo/flip) */
  estimated_resale?: number;
}

export interface ViabilityResult {
  /** Lance máximo sugerido (avaliação * (1 - desconto/100)) */
  max_bid: number;
  /** Detalhamento dos custos extras */
  extra_costs: {
    itbi: number;
    registro: number;
    condominio: number;
    iptu: number;
    commission: number;
    renovation: number;
    total: number;
  };
  /** Custo total = lance máximo + custos extras */
  total_cost: number;
  /** Custo total como % da avaliação */
  appraisal_pct: number;
  /** ROI anual estimado % (se monthly_rent ou estimated_resale informado) */
  roi_pct?: number;
  /** Meses para break-even (se monthly_rent informado) */
  break_even_months?: number;
}

/** Custos padrão do mercado brasileiro */
export const DEFAULT_COSTS = {
  /** ITBI padrão (2.5% sobre o lance) */
  itbi_pct: 2.5,
  /** Registro/cartório padrão (R$) */
  registro: 3000,
  /** Comissão do leiloeiro padrão (5% sobre o lance) */
  commission_pct: 5,
} as const;

/**
 * Calcula a viabilidade financeira de um lance em leilão
 *
 * @param input - Parâmetros de entrada (avaliação, desconto, custos extras)
 * @returns Resultado com lance máximo, custo total, ROI e break-even
 *
 * Exemplo:
 * ```typescript
 * const result = calculateViability({
 *   appraisalValue: 500000,
 *   desiredDiscountPct: 30,
 *   extraCosts: { condominio: 15000, iptu: 5000, renovation: 30000 },
 *   monthly_rent: 3000
 * });
 * // max_bid: 350000
 * // total_cost: ~433000
 * // roi_pct: ~8.3
 * // break_even_months: 144
 * ```
 */
export function calculateViability(input: ViabilityInput): ViabilityResult {
  const { appraisalValue, desiredDiscountPct, extraCosts = {}, monthly_rent, estimated_resale } = input;

  // Validação: avaliação inválida ou zerada
  if (appraisalValue <= 0) {
    return zeroResult();
  }

  // Clampa desconto entre 0 e 100%
  const clampedDiscount = Math.min(100, Math.max(0, desiredDiscountPct));

  // Se desconto >= 100%, lance máximo é zero - retorna resultado zerado
  if (clampedDiscount >= 100) {
    return zeroResult();
  }

  const max_bid = appraisalValue * (1 - clampedDiscount / 100);

  // Calcula cada custo extra (usa valor informado ou default)
  // Se o valor informado for < 1, trata como percentual do lance
  const itbi = resolveCost(extraCosts.itbi, max_bid, DEFAULT_COSTS.itbi_pct / 100);
  const registro = extraCosts.registro ?? DEFAULT_COSTS.registro;
  const condominio = extraCosts.condominio ?? 0;
  const iptu = extraCosts.iptu ?? 0;
  const commission = resolveCost(extraCosts.commission, max_bid, DEFAULT_COSTS.commission_pct / 100);
  const renovation = extraCosts.renovation ?? 0;

  const extra_total = itbi + registro + condominio + iptu + commission + renovation;
  const total_cost = max_bid + extra_total;
  const appraisal_pct = (total_cost / appraisalValue) * 100;

  let roi_pct: number | undefined;
  let break_even_months: number | undefined;

  // ROI para imóvel de renda (aluguel)
  if (monthly_rent && monthly_rent > 0) {
    roi_pct = (monthly_rent * 12 / total_cost) * 100;
    break_even_months = Math.ceil(total_cost / monthly_rent);
  }
  // ROI para flip/revenda (veículos, imóveis para revenda rápida)
  else if (estimated_resale && estimated_resale > 0) {
    roi_pct = ((estimated_resale - total_cost) / total_cost) * 100;
  }

  return {
    max_bid: round2(max_bid),
    extra_costs: {
      itbi: round2(itbi),
      registro: round2(registro),
      condominio: round2(condominio),
      iptu: round2(iptu),
      commission: round2(commission),
      renovation: round2(renovation),
      total: round2(extra_total),
    },
    total_cost: round2(total_cost),
    appraisal_pct: round2_pct(appraisal_pct),
    roi_pct: roi_pct ? round2_pct(roi_pct) : undefined,
    break_even_months,
  };
}

/**
 * Resolve um custo que pode vir como valor absoluto ou percentual
 * Se valor >= 1: trata como valor absoluto (R$)
 * Se valor > 0 e < 1: trata como percentual (ex: 0.025 = 2.5%)
 * Se undefined/0: usa defaultPct * baseValue
 */
function resolveCost(value: number | undefined, baseValue: number, defaultPct: number): number {
  if (value === undefined || value === 0) {
    return baseValue * defaultPct;
  }
  if (value > 0 && value < 1) {
    // Trata como percentual (ex: 0.025 = 2.5%)
    return baseValue * value;
  }
  // Trata como valor absoluto
  return value;
}

/** Retorna resultado zerado para casos de avaliação inválida */
function zeroResult(): ViabilityResult {
  return {
    max_bid: 0,
    extra_costs: {
      itbi: 0,
      registro: 0,
      condominio: 0,
      iptu: 0,
      commission: 0,
      renovation: 0,
      total: 0,
    },
    total_cost: 0,
    appraisal_pct: 0,
  };
}

/** Valor máximo permitido para Decimal(15,2) = 999,999,999,999.99 */
const MAX_DECIMAL_15_2 = 999_999_999_999.99;
/** Valor máximo permitido para Decimal(5,2) = 999.99 */
const MAX_DECIMAL_5_2 = 999.99;

/** Arredonda para 2 casas decimais e limita ao máximo do Decimal(15,2) */
function round2(n: number): number {
  const rounded = Math.round(n * 100) / 100;
  return Math.min(rounded, MAX_DECIMAL_15_2);
}

/** Arredonda para 2 casas decimais e limita ao máximo do Decimal(5,2) */
function round2_pct(n: number): number {
  const rounded = Math.round(n * 100) / 100;
  return Math.min(rounded, MAX_DECIMAL_5_2);
}

/**
 * Presets de desconto para UX rápida
 */
export const DISCOUNT_PRESETS = [
  { name: "Conservador", discount: 20, description: "Baixo risco, menor retorno", color: "blue" },
  { name: "Moderado", discount: 30, description: "Equilíbrio risco/retorno", color: "green" },
  { name: "Agressivo", discount: 40, description: "Alto risco, maior potencial", color: "orange" },
] as const;

/**
 * Gera texto explicativo do resultado
 */
export function generateViabilityRationale(result: ViabilityResult, input: ViabilityInput): string {
  const parts = [
    `Lance máximo: R$ ${result.max_bid.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    `Custo total: R$ ${result.total_cost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} (${result.appraisal_pct.toFixed(1)}% da avaliação)`,
    `ITBI: R$ ${result.extra_costs.itbi.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    `Registro: R$ ${result.extra_costs.registro.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    `Comissão: R$ ${result.extra_costs.commission.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
  ];

  if (result.extra_costs.condominio > 0) {
    parts.push(`Condomínio atrasado: R$ ${result.extra_costs.condominio.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`);
  }
  if (result.extra_costs.iptu > 0) {
    parts.push(`IPTU atrasado: R$ ${result.extra_costs.iptu.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`);
  }
  if (result.extra_costs.renovation > 0) {
    parts.push(`Reforma estimada: R$ ${result.extra_costs.renovation.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`);
  }

  if (result.roi_pct !== undefined) {
    if (input.monthly_rent) {
      parts.push(`ROE (aluguel): ${result.roi_pct.toFixed(1)}% a.a. | Break-even: ${result.break_even_months} meses`);
    } else {
      parts.push(`ROI (revenda): ${result.roi_pct.toFixed(1)}%`);
    }
  }

  return parts.join(" | ");
}