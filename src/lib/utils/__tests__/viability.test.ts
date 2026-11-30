// @ts-nocheck
import { calculateViability, DEFAULT_COSTS, generateViabilityRationale, DISCOUNT_PRESETS } from '@/lib/utils/viability'

describe('calculateViability', () => {
  it('computes max_bid correctly', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      extraCosts: { itbi: 12500, registro: 3000, condominio: 15000, iptu: 5000, commission: 17500, renovation: 30000 }
    })
    expect(result.max_bid).toBe(350000) // 500000 * 0.7
    expect(result.total_cost).toBe(433000) // 350000 + 83000
    expect(result.appraisal_pct).toBeCloseTo(86.6, 1)
  })

  it('uses default costs when not provided', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
    })
    // max_bid = 350000, ITBI = 2.5% of max_bid = 8750
    expect(result.extra_costs.itbi).toBe(8750) // 2.5% of 350000
    expect(result.extra_costs.registro).toBe(3000)
    expect(result.extra_costs.commission).toBe(17500) // 5% of 350000
  })

  it('handles zero appraisal', () => {
    const result = calculateViability({ appraisalValue: 0, desiredDiscountPct: 30 })
    expect(result.max_bid).toBe(0)
    expect(result.total_cost).toBe(0)
  })

  it('handles negative appraisal', () => {
    const result = calculateViability({ appraisalValue: -100, desiredDiscountPct: 30 })
    expect(result.max_bid).toBe(0)
    expect(result.total_cost).toBe(0)
  })

  it('clamps discount to 100%', () => {
    const result = calculateViability({ appraisalValue: 500000, desiredDiscountPct: 150 })
    expect(result.max_bid).toBe(0)
    // When max_bid is 0, total_cost should also be 0 (no point in bidding 0)
    expect(result.total_cost).toBe(0)
    expect(result.appraisal_pct).toBe(0)
  })

  it('clamps discount to 0% minimum', () => {
    const result = calculateViability({ appraisalValue: 500000, desiredDiscountPct: -10 })
    expect(result.max_bid).toBe(500000)
  })

  it('computes ROI for rental property', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      extraCosts: { renovation: 30000 },
      monthly_rent: 3000
    })
    // max_bid = 350000
    // itbi = 8750 (2.5%)
    // registro = 3000
    // commission = 17500 (5%)
    // renovation = 30000
    // total_cost = 350000 + 8750 + 3000 + 17500 + 30000 = 409250
    // ROI = (3000 * 12) / 409250 * 100 = 8.79%
    expect(result.roi_pct).toBeCloseTo(8.8, 1)
    expect(result.break_even_months).toBe(137) // ceil(409250 / 3000)
  })

  it('computes ROI for resale (flip)', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      estimated_resale: 600000
    })
    // max_bid = 350000
    // total_cost = 350000 + 8750 + 3000 + 17500 = 379250
    // ROI = (600000 - 379250) / 379250 * 100 = 58.2%
    expect(result.roi_pct).toBeCloseTo(58.2, 1)
    expect(result.break_even_months).toBeUndefined()
  })

  it('handles partial extra costs', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      extraCosts: { condominio: 10000 }
    })
    // Should use defaults for itbi, registro, commission
    expect(result.extra_costs.condominio).toBe(10000)
    expect(result.extra_costs.itbi).toBe(8750)
    expect(result.extra_costs.registro).toBe(3000)
    expect(result.extra_costs.commission).toBe(17500)
  })

  it('accepts percentage values for itbi and commission (values < 1)', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      extraCosts: { itbi: 0.03, commission: 0.06 } // 3% and 6%
    })
    expect(result.extra_costs.itbi).toBe(10500) // 3% of 350000
    expect(result.extra_costs.commission).toBe(21000) // 6% of 350000
  })

  it('rounds all monetary values to 2 decimal places', () => {
    const result = calculateViability({
      appraisalValue: 100000,
      desiredDiscountPct: 33.33,
      extraCosts: { itbi: 1234.567 }
    })
    // 100000 * (1 - 33.33/100) = 100000 * 0.6667 = 66670
    expect(result.max_bid).toBe(66670)
    expect(result.extra_costs.itbi).toBe(1234.57)
    // total_cost = 66670 + 1234.57 + 3000 + 3333.5 (5% commission) = 74238.07
    expect(result.total_cost).toBe(74238.07)
  })

  it('returns correct structure with all fields', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
    })
    expect(result).toHaveProperty('max_bid')
    expect(result).toHaveProperty('extra_costs')
    expect(result.extra_costs).toHaveProperty('itbi')
    expect(result.extra_costs).toHaveProperty('registro')
    expect(result.extra_costs).toHaveProperty('condominio')
    expect(result.extra_costs).toHaveProperty('iptu')
    expect(result.extra_costs).toHaveProperty('commission')
    expect(result.extra_costs).toHaveProperty('renovation')
    expect(result.extra_costs).toHaveProperty('total')
    expect(result).toHaveProperty('total_cost')
    expect(result).toHaveProperty('appraisal_pct')
    expect(result).toHaveProperty('roi_pct')
    expect(result).toHaveProperty('break_even_months')
  })
})

describe('DEFAULT_COSTS', () => {
  it('has correct default values', () => {
    expect(DEFAULT_COSTS.itbi_pct).toBe(2.5)
    expect(DEFAULT_COSTS.registro).toBe(3000)
    expect(DEFAULT_COSTS.commission_pct).toBe(5)
  })
})

describe('DISCOUNT_PRESETS', () => {
  it('has three presets with correct structure', () => {
    expect(DISCOUNT_PRESETS).toHaveLength(3)
    expect(DISCOUNT_PRESETS[0]).toEqual({ name: 'Conservador', discount: 20, description: 'Baixo risco, menor retorno', color: 'blue' })
    expect(DISCOUNT_PRESETS[1]).toEqual({ name: 'Moderado', discount: 30, description: 'Equilíbrio risco/retorno', color: 'green' })
    expect(DISCOUNT_PRESETS[2]).toEqual({ name: 'Agressivo', discount: 40, description: 'Alto risco, maior potencial', color: 'orange' })
  })
})

describe('generateViabilityRationale', () => {
  it('generates readable explanation', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      extraCosts: { condominio: 15000, iptu: 5000, renovation: 30000 },
      monthly_rent: 3000
    })
    const rationale = generateViabilityRationale(result, {
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      extraCosts: { condominio: 15000, iptu: 5000, renovation: 30000 },
      monthly_rent: 3000
    })
    expect(rationale).toContain('Lance máximo')
    expect(rationale).toContain('Custo total')
    expect(rationale).toContain('ROE')
    expect(rationale).toContain('Break-even')
    expect(rationale).toContain('Condomínio atrasado')
    expect(rationale).toContain('IPTU atrasado')
    expect(rationale).toContain('Reforma estimada')
  })
})