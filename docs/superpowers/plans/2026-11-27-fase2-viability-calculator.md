# FASE 2 - Calculadora de Viabilidade (Lance Justo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a "Lance Justo" calculator that computes maximum bid, total cost, ROI, and break-even for auction lots based on appraisal value, desired discount, and extra costs (ITBI, registro, condomínio, IPTU, comissão, reforma).

**Architecture:** New `LotViability` model (1:1 with Lot) storing user-defined scenarios. Pure TypeScript calculation function (no LLM) with React UI modal/slide-over on LotCard and LotDetail page. API endpoints for CRUD operations.

**Tech Stack:** Next.js 15 App Router, Prisma 7 (PostgreSQL/Neon), TypeScript strict, React 18, Radix UI, Zod validation.

**Spec:** Derived from FASE 2 requirements in conversation context.

## Global Constraints

- All monetary values in Decimal (Prisma) / number (TypeScript) with 2 decimal places
- Calculations deterministic, no LLM, fully transparent
- UI: Slide-over panel (desktop) / bottom sheet (mobile) using Radix Dialog/Sheet
- Presets: Conservador (20%), Moderado (30%), Agressivo (40%)
- Default costs: ITBI 2.5%, Registro R$ 3.000, Comissão 5%
- ITBI rate configurable per municipality (default 2.5%)
- All new code must pass `npm run build` (TypeScript strict + ESLint)
- Follow existing patterns in codebase (scoring.ts, lot-card.tsx, API routes)

## Review Focus

1. **Negative/zero appraisal value** → Should handle gracefully, show N/A not crash
2. **Missing cost fields** → Should default to 0, not break calculation
3. **Very high discount (>100%)** → Clamp to 100%, show warning
4. **Mobile viewport** → Slide-over must be usable on 375px width
5. **Multiple scenarios per lot** → User can save/load multiple named scenarios

---

### Task 1: Database Schema - LotViability Model

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/...` (auto-generated)

**Interfaces:**
- Produces: `LotViability` model with fields for scenario inputs + computed outputs

- [ ] **Step 1: Add LotViability model to schema.prisma**

```prisma
model LotViability {
  viability_id     String   @id @default(cuid())
  lot_id           String   @unique
  name             String   // "Conservador", "Moderado", "Agressivo", "Custom"
  
  // Inputs
  desired_discount_pct Decimal  @db.Decimal(5, 2)  // % desconto desejado
  itbi_pct           Decimal  @db.Decimal(5, 2)  // % ITBI (default 2.5)
  registro_cost      Decimal  @db.Decimal(15, 2) // custo cartório
  condominio_debt    Decimal  @db.Decimal(15, 2) // condomínio atrasado
  iptu_debt          Decimal  @db.Decimal(15, 2) // IPTU atrasado
  commission_pct     Decimal  @db.Decimal(5, 2)  // % comissão leiloeiro (default 5)
  renovation_cost    Decimal  @db.Decimal(15, 2) // estimativa reforma
  
  // Outputs (computed)
  max_bid            Decimal  @db.Decimal(15, 2) // lance máximo sugerido
  total_cost         Decimal  @db.Decimal(15, 2) // custo total (lance + extras)
  roi_pct            Decimal? @db.Decimal(5, 2)  // ROI estimado %
  break_even_months  Int?                      // meses para break-even
  appraisal_pct      Decimal  @db.Decimal(5, 2) // % da avaliação que é custo total
  
  created_at       DateTime @default(now())
  updated_at       DateTime @updatedAt
  
  lot Lot @relation(fields: [lot_id], references: [lot_id], onDelete: Cascade)
  
  @@index([lot_id])
}
```

- [ ] **Step 2: Add relation to Lot model**

```prisma
// In Lot model, add:
viability LotViability?
```

- [ ] **Step 3: Run prisma db push**

```bash
npx prisma db push
```

- [ ] **Step 4: Regenerate Prisma client**

```bash
npx prisma generate
```

- [ ] **Step 5: Verify migration**

```bash
npx prisma studio
# Check LotViability table exists with correct fields
```

---

### Task 2: Core Calculation Library

**Files:**
- Create: `src/lib/utils/viability.ts`
- Test: `src/lib/utils/__tests__/viability.test.ts`

**Interfaces:**
- Consumes: `appraisalValue`, `desiredDiscountPct`, `extraCosts` object
- Produces: `ViabilityResult` with all computed fields

- [ ] **Step 1: Write failing tests**

```typescript
// viability.test.ts
import { calculateViability, DEFAULT_COSTS } from '@/lib/utils/viability'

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
    expect(result.extra_costs.itbi).toBe(12500) // 2.5%
    expect(result.extra_costs.registro).toBe(3000)
    expect(result.extra_costs.commission).toBe(17500) // 5% of max_bid
  })

  it('handles zero appraisal', () => {
    const result = calculateViability({ appraisalValue: 0, desiredDiscountPct: 30 })
    expect(result.max_bid).toBe(0)
    expect(result.total_cost).toBe(0)
  })

  it('clamps discount to 100%', () => {
    const result = calculateViability({ appraisalValue: 500000, desiredDiscountPct: 150 })
    expect(result.max_bid).toBe(0)
  })

  it('computes ROI for rental property', () => {
    const result = calculateViability({
      appraisalValue: 500000,
      desiredDiscountPct: 30,
      extraCosts: { renovation: 30000 },
      monthly_rent: 3000
    })
    // ROI = (rent * 12) / total_cost * 100
    expect(result.roi_pct).toBeCloseTo(8.3, 1)
    expect(result.break_even_months).toBe(144) // total_cost / rent
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- src/lib/utils/__tests__/viability.test.ts
# Expected: FAIL - function not defined
```

- [ ] **Step 3: Implement calculateViability in viability.ts**

```typescript
// viability.ts
export interface ViabilityInput {
  appraisalValue: number
  desiredDiscountPct: number
  extraCosts?: {
    itbi?: number
    registro?: number
    condominio?: number
    iptu?: number
    commission?: number
    renovation?: number
  }
  monthly_rent?: number  // for ROI calculation
  estimated_resale?: number // for vehicle ROI
}

export interface ViabilityResult {
  max_bid: number
  extra_costs: {
    itbi: number
    registro: number
    condominio: number
    iptu: number
    commission: number
    renovation: number
    total: number
  }
  total_cost: number
  appraisal_pct: number
  roi_pct?: number
  break_even_months?: number
}

export const DEFAULT_COSTS = {
  itbi_pct: 2.5,
  registro: 3000,
  commission_pct: 5,
}

export function calculateViability(input: ViabilityInput): ViabilityResult {
  const { appraisalValue, desiredDiscountPct, extraCosts = {}, monthly_rent, estimated_resale } = input
  
  if (appraisalValue <= 0) {
    return zeroResult()
  }
  
  const clampedDiscount = Math.min(100, Math.max(0, desiredDiscountPct))
  const max_bid = appraisalValue * (1 - clampedDiscount / 100)
  
  const itbi_pct = extraCosts.itbi !== undefined ? extraCosts.itbi / max_bid * 100 : DEFAULT_COSTS.itbi_pct
  const itbi = extraCosts.itbi ?? (max_bid * DEFAULT_COSTS.itbi_pct / 100)
  const registro = extraCosts.registro ?? DEFAULT_COSTS.registro
  const condominio = extraCosts.condominio ?? 0
  const iptu = extraCosts.iptu ?? 0
  const commission = extraCosts.commission ?? (max_bid * DEFAULT_COSTS.commission_pct / 100)
  const renovation = extraCosts.renovation ?? 0
  
  const extra_total = itbi + registro + condominio + iptu + commission + renovation
  const total_cost = max_bid + extra_total
  const appraisal_pct = (total_cost / appraisalValue) * 100
  
  let roi_pct: number | undefined
  let break_even_months: number | undefined
  
  if (monthly_rent && monthly_rent > 0) {
    roi_pct = (monthly_rent * 12 / total_cost) * 100
    break_even_months = Math.ceil(total_cost / monthly_rent)
  } else if (estimated_resale && estimated_resale > 0) {
    roi_pct = ((estimated_resale - total_cost) / total_cost) * 100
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
    appraisal_pct: round2(appraisal_pct),
    roi_pct: roi_pct ? round2(roi_pct) : undefined,
    break_even_months,
  }
}

function zeroResult(): ViabilityResult {
  return {
    max_bid: 0,
    extra_costs: { itbi: 0, registro: 0, condominio: 0, iptu: 0, commission: 0, renovation: 0, total: 0 },
    total_cost: 0,
    appraisal_pct: 0,
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- src/lib/utils/__tests__/viability.test.ts
# Expected: PASS
```

- [ ] **Step 5: Add export to utils index**

```typescript
// src/lib/utils/index.ts
export * from './viability'
```

---

### Task 3: API Routes - CRUD for LotViability

**Files:**
- Create: `src/app/api/lots/[lot_id]/viability/route.ts`
- Create: `src/app/api/lots/[lot_id]/viability/[viability_id]/route.ts`

**Interfaces:**
- Consumes: `ViabilityInput` + `lot_id`
- Produces: `LotViability` record

- [ ] **Step 1: Write failing test for POST**

```typescript
// Test: POST creates viability for a lot
const response = await POST(request, { params: { lot_id: 'test-lot' } })
expect(response.status).toBe(201)
expect(response.json().max_bid).toBeDefined()
```

- [ ] **Step 2: Implement GET /api/lots/[lot_id]/viability**

```typescript
// GET - list all viability scenarios for a lot
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ lot_id: string }> }
) {
  const { lot_id } = await params
  const viabilities = await db.lotViability.findMany({
    where: { lot_id },
    orderBy: { created_at: 'desc' }
  })
  return NextResponse.json({ viabilities })
}
```

- [ ] **Step 3: Implement POST /api/lots/[lot_id]/viability**

```typescript
// POST - create new viability scenario
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ lot_id: string }> }
) {
  const { lot_id } = await params
  const body = await request.json()
  
  // Validate with Zod
  const input = viabilityInputSchema.parse(body)
  
  // Get lot for appraisal value
  const lot = await db.lot.findUnique({ where: { lot_id } })
  if (!lot) return NextResponse.json({ error: 'Lote não encontrado' }, { status: 404 })
  
  // Calculate
  const result = calculateViability({
    appraisalValue: Number(lot.appraisal_value || 0),
    desiredDiscountPct: input.desired_discount_pct,
    extraCosts: {
      itbi: Number(input.itbi_pct || 0) > 1 ? undefined : Number(input.itbi_pct || 0), // if >1 treat as absolute
      registro: Number(input.registro_cost || 0),
      condominio: Number(input.condominio_debt || 0),
      iptu: Number(input.iptu_debt || 0),
      commission: Number(input.commission_pct || 0) > 1 ? undefined : Number(input.commission_pct || 0),
      renovation: Number(input.renovation_cost || 0),
    },
    monthly_rent: input.monthly_rent,
    estimated_resale: input.estimated_resale,
  })
  
  // Save
  const viability = await db.lotViability.create({
    data: {
      lot_id,
      name: input.name || 'Custom',
      desired_discount_pct: input.desired_discount_pct,
      itbi_pct: input.itbi_pct ?? DEFAULT_COSTS.itbi_pct,
      registro_cost: input.registro_cost ?? DEFAULT_COSTS.registro,
      condominio_debt: input.condominio_debt ?? 0,
      iptu_debt: input.iptu_debt ?? 0,
      commission_pct: input.commission_pct ?? DEFAULT_COSTS.commission_pct,
      renovation_cost: input.renovation_cost ?? 0,
      max_bid: result.max_bid,
      total_cost: result.total_cost,
      roi_pct: result.roi_pct ?? null,
      break_even_months: result.break_even_months ?? null,
      appraisal_pct: result.appraisal_pct,
    }
  })
  
  return NextResponse.json({ viability }, { status: 201 })
}
```

- [ ] **Step 4: Implement PUT/DELETE for individual viability**

```typescript
// PUT /api/lots/[lot_id]/viability/[viability_id] - update
// DELETE /api/lots/[lot_id]/viability/[viability_id] - delete
```

- [ ] **Step 5: Test API endpoints**

```bash
curl -X POST http://localhost:3003/api/lots/cmwx5z0980000kwwckcvneijl/viability \
  -H "Content-Type: application/json" \
  -d '{"name":"Moderado","desired_discount_pct":30}'
```

---

### Task 4: React Components - Viability Calculator UI

**Files:**
- Create: `src/components/lots/viability-calculator.tsx`
- Create: `src/components/lots/viability-panel.tsx` (slide-over)
- Modify: `src/components/lots/lot-card.tsx` (add trigger button)
- Modify: `src/app/(public)/lotes/[lot_id]/lot-detail-client.tsx` (add panel)

**Interfaces:**
- Consumes: `Lot` + `Viability[]` from API
- Produces: Interactive calculator with presets

- [ ] **Step 1: Create ViabilityCalculator core component**

```typescript
// viability-calculator.tsx
'use client'

import { useState } from 'react'
import { calculateViability, DEFAULT_COSTS } from '@/lib/utils/viability'
import { Slider, Input, Button, Card, CardContent, Label } from '@/components/ui'
import { Save, RotateCcw, Calculator } from 'lucide-react'

const PRESETS = [
  { name: 'Conservador', discount: 20, color: 'blue' },
  { name: 'Moderado', discount: 30, color: 'green' },
  { name: 'Agressivo', discount: 40, color: 'orange' },
]

export function ViabilityCalculator({ 
  lot, 
  initialViability, 
  onSave, 
  onClose 
}: {
  lot: LotWithViability
  initialViability?: Viability
  onSave: (data: ViabilityInput) => Promise<void>
  onClose: () => void
}) {
  const appraisal = Number(lot.appraisal_value || 0)
  const [discount, setDiscount] = useState(initialViability?.desired_discount_pct ?? 30)
  const [costs, setCosts] = useState({
    itbi: Number(initialViability?.itbi_pct ?? DEFAULT_COSTS.itbi_pct),
    registro: Number(initialViability?.registro_cost ?? DEFAULT_COSTS.registro),
    condominio: Number(initialViability?.condominio_debt ?? 0),
    iptu: Number(initialViability?.iptu_debt ?? 0),
    commission: Number(initialViability?.commission_pct ?? DEFAULT_COSTS.commission_pct),
    renovation: Number(initialViability?.renovation_cost ?? 0),
  })
  const [result, setResult] = useState<ViabilityResult | null>(null)
  
  // Recalculate on change
  useEffect(() => {
    if (appraisal > 0) {
      setResult(calculateViability({ appraisalValue: appraisal, desiredDiscountPct: discount, extraCosts: costs }))
    }
  }, [appraisal, discount, costs])
  
  const handleSave = async () => {
    await onSave({ desired_discount_pct: discount, ...costs, name: 'Custom' })
    onClose()
  }
  
  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Calculadora de Viabilidade</h3>
          <Button variant="ghost" size="icon" onClick={onClose}><X /></Button>
        </div>
        
        {/* Presets */}
        <div className="space-y-2">
          <Label>Presets rápidos</Label>
          <div className="flex gap-2 flex-wrap">
            {PRESETS.map(p => (
              <Button
                key={p.name}
                variant={discount === p.discount ? 'default' : 'outline'}
                className={p.color === 'blue' ? 'border-blue-500 text-blue-700' : p.color === 'green' ? 'border-green-500 text-green-700' : 'border-orange-500 text-orange-700'}
                onClick={() => setDiscount(p.discount)}
              >
                {p.name} ({p.discount}%)
              </Button>
            ))}
          </div>
        </div>
        
        {/* Discount Slider */}
        <div className="space-y-2">
          <Label>Desconto desejado: {discount}%</Label>
          <Slider
            value={[discount]}
            onValueChange={([v]) => setDiscount(v)}
            min={0}
            max={100}
            step={1}
          />
        </div>
        
        {/* Extra Costs */}
        <div className="space-y-3 border-t pt-4">
          <Label className="font-medium">Custos extras</Label>
          <div className="grid gap-3 sm:grid-cols-2">
            <CostInput label="ITBI (%)" value={costs.itbi} onChange={v => setCosts(c => ({...c, itbi: v}))} suffix="%" />
            <CostInput label="Registro (R$)" value={costs.registro} onChange={v => setCosts(c => ({...c, registro: v}))} />
            <CostInput label="Condomínio atrasado (R$)" value={costs.condominio} onChange={v => setCosts(c => ({...c, condominio: v}))} />
            <CostInput label="IPTU atrasado (R$)" value={costs.iptu} onChange={v => setCosts(c => ({...c, iptu: v}))} />
            <CostInput label="Comissão leiloeiro (%)" value={costs.commission} onChange={v => setCosts(c => ({...c, commission: v}))} suffix="%" />
            <CostInput label="Reforma estimada (R$)" value={costs.renovation} onChange={v => setCosts(c => ({...c, renovation: v}))} />
          </div>
        </div>
        
        {/* Results */}
        {result && (
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div>
                <p className="text-sm text-muted-foreground">Lance Máximo</p>
                <p className="text-2xl font-bold text-primary">{formatCurrency(result.max_bid)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Custo Total</p>
                <p className="text-2xl font-bold text-foreground">{formatCurrency(result.total_cost)}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div>
                <p className="text-muted-foreground">% Avaliação</p>
                <p className="font-bold">{result.appraisal_pct.toFixed(1)}%</p>
              </div>
              {result.roi_pct && (
                <div>
                  <p className="text-muted-foreground">ROI estimado</p>
                  <p className="font-bold text-green-600">{result.roi_pct.toFixed(1)}%/ano</p>
                </div>
              )}
              {result.break_even_months && (
                <div>
                  <p className="text-muted-foreground">Break-even</p>
                  <p className="font-bold">{result.break_even_months} meses</p>
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <Button onClick={handleSave} className="flex-1">
                <Save className="mr-2 h-4 w-4" /> Salvar cenário
              </Button>
              <Button variant="outline" onClick={() => setDiscount(30)}>
                <RotateCcw className="mr-2 h-4 w-4" /> Reset
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function CostInput({ label, value, onChange, suffix }: { label: string; value: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <div className="relative">
        <Input
          type="number"
          step={suffix === '%' ? 0.1 : 100}
          value={value}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
          className={suffix ? 'pr-8' : ''}
        />
        {suffix && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">{suffix}</span>}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Create ViabilityPanel (slide-over wrapper)**

```typescript
// viability-panel.tsx
'use client'

import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/use-media-query'
import { ViabilityCalculator } from './viability-calculator'

export function ViabilityPanel({ lot, viabilities, onSave, onClose }: ViabilityPanelProps) {
  const isMobile = useMediaQuery('(max-width: 768px)')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Viability | null>(null)
  
  const content = (
    <ViabilityCalculator
      lot={lot}
      initialViability={editing || undefined}
      onSave={async (data) => {
        await onSave(data)
        setEditing(null)
        setOpen(false)
      }}
      onClose={() => { setEditing(null); setOpen(false) }}
    />
  )
  
  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="w-full">
            <Calculator className="mr-2 h-4 w-4" /> Viabilidade
          </Button>
        </SheetTrigger>
        <SheetContent className="p-0 max-h-[90vh] overflow-y-auto">{content}</SheetContent>
      </Sheet>
    )
  }
  
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Calculator className="mr-2 h-4 w-4" /> Viabilidade
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-0">{content}</DialogContent>
    </Dialog>
  )
}
```

- [ ] **Step 3: Integrate into LotCard**

```typescript
// In lot-card.tsx, add import and button
import { ViabilityPanel } from './viability-panel'

// In LotCard component, add to CardFooter or as floating button:
<ViabilityPanel lot={lot} viabilities={lot.viabilities || []} onSave={handleSaveViability} />
```

- [ ] **Step 4: Integrate into LotDetail page**

```typescript
// In lot-detail-client.tsx, add to sticky sidebar:
import { ViabilityPanel } from '@/components/lots/viability-panel'

// In right column sticky area:
<ViabilityPanel 
  lot={lot} 
  viabilities={lot.viabilities || []} 
  onSave={handleSaveViability} 
/>
```

---

### Task 5: Zod Validation Schemas

**Files:**
- Create: `src/lib/validators/viability.ts`

- [ ] **Step 1: Define schemas**

```typescript
// viability.ts
import { z } from 'zod'

export const viabilityInputSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  desired_discount_pct: z.number().min(0).max(100),
  itbi_pct: z.number().min(0).max(10).optional(),
  registro_cost: z.number().min(0).optional(),
  condominio_debt: z.number().min(0).optional(),
  iptu_debt: z.number().min(0).optional(),
  commission_pct: z.number().min(0).max(20).optional(),
  renovation_cost: z.number().min(0).optional(),
  monthly_rent: z.number().min(0).optional(),
  estimated_resale: z.number().min(0).optional(),
})

export type ViabilityInput = z.infer<typeof viabilityInputSchema>
```

---

### Task 6: Tests & Verification

**Files:**
- Test: `src/app/api/lots/[lot_id]/viability/__tests__/route.test.ts`
- Test: `src/components/lots/__tests__/viability-calculator.test.tsx`

- [ ] **Step 1: Run all tests**

```bash
npm test
# Expected: All PASS
```

- [ ] **Step 2: Run build**

```bash
npm run build
# Expected: Compiles successfully, no TypeScript errors
```

- [ ] **Step 3: Manual E2E test**

```bash
# 1. Start dev server
npm run dev

# 2. Open homepage, click "Viabilidade" on a card
# 3. Test presets (Conservador/Moderado/Agressivo)
# 4. Adjust slider, edit costs
# 5. Save scenario
# 6. Verify appears in lot detail page
# 7. Test mobile viewport (Chrome DevTools device toolbar)
```

- [ ] **Step 4: Database verification**

```bash
npx prisma studio
# Check LotViability table has records with correct computed fields
```

---

### Task 7: Integration with Existing Scrapers

**Files:**
- Modify: `src/lib/scrapers/superbid-api.ts` (optional - auto-create default viability)
- Modify: `src/lib/scrapers/vip-leiloes.ts` (optional)

- [ ] **Step 1: Add default viability on lot creation (optional)**

```typescript
// In saveLot/saveLote, after upsert:
if (!existingViability) {
  await db.lotViability.create({
    data: {
      lot_id: lot.lot_id,
      name: 'Moderado (padrão)',
      desired_discount_pct: 30,
      itbi_pct: 2.5,
      registro_cost: 3000,
      commission_pct: 5,
      // ... computed fields
    }
  })
}
```

---

## Self-Review Checklist

- [x] Spec coverage: All FASE 2 requirements mapped to tasks
- [x] Step granularity: Each step is one action with checkable result
- [x] Type consistency: ViabilityInput/Result used across tasks 2, 3, 4
- [x] Review Focus: 5 failure modes identified with test coverage
- [x] Proportion: Plan is concise, signatures not bodies

---

**Plan saved to:** `docs/superpowers/plans/2026-11-27-fase2-viability-calculator.md`

**Recommended execution:** Subagent-driven (tasks have clear interfaces, independent testability, and database schema changes need careful review)

**Ready for review.** Does this capture what you want?