// Fórmula determinística da Nota de Oportunidade (0-100)
// Esta função é pura e testável - não depende de IA

export interface ScoringInput {
  discount_pct: number;        // % de desconto (0-100+)
  occupancy: "free" | "occupied" | "unknown";
  liens: {
    condominium: number;
    iptu: number;
    other: Array<{ description: string; amount: number }>;
  };
  asset_type: "property" | "vehicle";
  liquidity: "high" | "medium" | "low";
  lot_minimum_bid: number;     // Lance mínimo do lote (para calcular % de ônus)
}

export interface ScoringResult {
  score: number;           // 0-100
  verdict: "recommend" | "caution" | "avoid";
  rationale: string;       // Justificativa textual
  breakdown: {
    discount: number;      // Pontos do desconto (0-40)
    occupancy: number;     // Pontos da ocupação (0-25)
    liens: number;         // Pontos dos ônus (0-20)
    liquidity: number;     // Pontos da liquidez (0-15)
  };
}

// Pesos da fórmula (somam 100)
const WEIGHTS = {
  discount: 40,      // Maior peso - desconto é o driver principal
  occupancy: 25,     // Ocupação é risco operacional alto
  liens: 20,         // Ônus financeiros reduzem atratividade
  liquidity: 15,     // Liquidez afeta facilidade de revenda
} as const;

export function calculateOpportunityScore(input: ScoringInput): ScoringResult {
  // 1. Componente DESCONTO (0-40 pontos)
  // Curva: linear até 30%, depois desacelera
  const discountScore = Math.min(40, (input.discount_pct / 100) * 40 * 1.5);
  const discountPoints = Math.round(Math.min(40, discountScore));

  // 2. Componente OCUPAÇÃO (0-25 pontos)
  const occupancyPoints = (() => {
    switch (input.occupancy) {
      case "free": return 25;
      case "unknown": return 12; // Risco médio
      case "occupied": return 0; // Risco alto - despeja, tempo, custo
    }
  })();

  // 3. Componente ÔNUS (0-20 pontos)
  // Baseado no % do valor do lance que os ônus representam
  const totalLiabs = input.liens.condominium + input.liens.iptu +
    input.liens.other.reduce((sum, d) => sum + d.amount, 0);

  // Estima valor do imóvel/veículo pelo lance mínimo / (1 - desconto)
  const estimatedValue = input.discount_pct > 0
    ? input.lot_minimum_bid / (1 - input.discount_pct / 100)
    : input.lot_minimum_bid * 2; // fallback conservador

  const liensPct = estimatedValue > 0 ? (totalLiabs / estimatedValue) * 100 : 0;

  const liensPoints = Math.max(0, Math.round(20 * (1 - liensPct / 20))); // 20% de ônus = 0 pontos

  // 4. Componente LIQUIDEZ (0-15 pontos)
  const liquidityPoints = (() => {
    switch (input.liquidity) {
      case "high": return 15;   // Imóveis em capitais, veículos populares
      case "medium": return 10; // Cidades médias, veículos comuns
      case "low": return 5;     // Áreas rurais, veículos nicho
    }
  })();

  // Score final
  const score = Math.max(0, Math.min(100,
    discountPoints + occupancyPoints + liensPoints + liquidityPoints
  ));

  // Veredito
  let verdict: ScoringResult["verdict"];
  if (score >= 70) verdict = "recommend";
  else if (score >= 40) verdict = "caution";
  else verdict = "avoid";

  // Rationale textual
  const rationaleParts: string[] = [];
  rationaleParts.push(`Desconto de ${input.discount_pct.toFixed(1)}% contribui com ${discountPoints} pontos.`);
  rationaleParts.push(`Ocupação "${input.occupancy}" contribui com ${occupancyPoints} pontos.`);
  if (totalLiabs > 0) {
    rationaleParts.push(`Ônus estimados em R$ ${totalLiabs.toLocaleString("pt-BR")} (${liensPct.toFixed(1)}% do valor) reduzem ${20 - liensPoints} pontos.`);
  } else {
    rationaleParts.push(`Sem ônus identificados: ${liensPoints} pontos.`);
  }
  rationaleParts.push(`Liquidez "${input.liquidity}" contribui com ${liquidityPoints} pontos.`);

  return {
    score,
    verdict,
    rationale: rationaleParts.join(" "),
    breakdown: {
      discount: discountPoints,
      occupancy: occupancyPoints,
      liens: liensPoints,
      liquidity: liquidityPoints,
    },
  };
}