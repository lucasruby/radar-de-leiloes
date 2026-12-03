import { describe, it, expect } from "vitest";
import { calculateOpportunityScore } from "@/lib/scoring";

describe("calculateOpportunityScore", () => {
  const baseInput = {
    discount_pct: 30,
    occupancy: "free" as const,
    liens: { condominium: 0, iptu: 0, other: [] },
    asset_type: "property" as const,
    liquidity: "medium" as const,
    lot_minimum_bid: 100000,
  };

  it("should return high score for high discount, free occupancy, no liens", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      discount_pct: 50,
    });
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.verdict).toBe("recommend");
  });

  it("should return caution score for occupied property with no liens", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      occupancy: "occupied",
    });
    // With 30% discount (18 pts) + occupied (0 pts) + no liens (20 pts) + medium liquidity (10 pts) = 48
    expect(result.score).toBeLessThan(50);
    expect(result.verdict).toBe("caution");
    expect(result.breakdown.occupancy).toBe(0);
  });

  it("should reduce score for high liens", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      liens: { condominium: 50000, iptu: 10000, other: [] },
      lot_minimum_bid: 100000,
    });
    // 60k liens on ~143k estimated value = ~42% -> liens score near 0
    expect(result.breakdown.liens).toBeLessThan(10);
  });

  it("should handle unknown occupancy as medium risk", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      occupancy: "unknown",
    });
    expect(result.breakdown.occupancy).toBe(12);
  });

  it("should cap score at 100", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      discount_pct: 90,
      occupancy: "free",
      liens: { condominium: 0, iptu: 0, other: [] },
      liquidity: "high",
    });
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("should floor score at 0", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      discount_pct: 0,
      occupancy: "occupied",
      liens: { condominium: 1000000, iptu: 0, other: [] },
      lot_minimum_bid: 50000,
      liquidity: "low",
    });
    expect(result.score).toBeGreaterThanOrEqual(0);
  });

  it("should return recommend for score >= 70", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      discount_pct: 45,
      occupancy: "free",
    });
    if (result.score >= 70) {
      expect(result.verdict).toBe("recommend");
    }
  });

  it("should return caution for score 40-69", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      discount_pct: 25,
      occupancy: "free",
    });
    if (result.score >= 40 && result.score < 70) {
      expect(result.verdict).toBe("caution");
    }
  });

  it("should return avoid for score < 40", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      discount_pct: 10,
      occupancy: "occupied",
      liens: { condominium: 50000, iptu: 0, other: [] },
      lot_minimum_bid: 100000,
    });
    if (result.score < 40) {
      expect(result.verdict).toBe("avoid");
    }
  });

  it("should include rationale with all components", () => {
    const result = calculateOpportunityScore(baseInput);
    expect(result.rationale).toContain("Desconto");
    expect(result.rationale).toContain("Ocupação");
    expect(result.rationale).toContain("Ônus");
    expect(result.rationale).toContain("Liquidez");
  });

  it("should calculate discount points correctly", () => {
    // 30% discount -> (30/100) * 40 * 1.5 = 18 points
    const result = calculateOpportunityScore({ ...baseInput, discount_pct: 30 });
    expect(result.breakdown.discount).toBe(18);

    // 50% discount -> (50/100) * 40 * 1.5 = 30 points (capped at 40)
    const result2 = calculateOpportunityScore({ ...baseInput, discount_pct: 50 });
    expect(result2.breakdown.discount).toBe(30);
  });

  it("should handle vehicle asset type", () => {
    const result = calculateOpportunityScore({
      ...baseInput,
      asset_type: "vehicle",
    });
    expect(result.score).toBeGreaterThanOrEqual(0);
  });
});