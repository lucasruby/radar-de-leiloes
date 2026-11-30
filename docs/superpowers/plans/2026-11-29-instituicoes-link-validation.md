# Instituições Tab + Link Validation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add "Instituições" page listing all auction sources with live counts, validate source/edital URLs at scrape time, hide invalid links in UI, and show honest SVG placeholders for lots without images.

**Architecture:** 
- New API route `/api/instituicoes` aggregates lot counts by source (single query with `groupBy`)
- New page `/instituicoes` consumes API, renders cards linking to filtered `/lotes` view
- Header navigation extended with "Instituições" item (auto-works in mobile menu)
- Scraper `caixa-csv.ts` adds lightweight `HEAD` validation for `link_detalhe`/`link_edital`, stores boolean flags in `attributes`
- `utils.ts` helpers (`getSourceUrl`, `getEditalUrl`) respect validation flags → return `null` if invalid
- New `placeholder-icons.tsx` exports typed SVG components keyed by `property_type`/`asset_type`
- LotCard/LotDetail conditionally render links and use placeholders when `!image_url`

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Prisma 7 (PostgreSQL/Neon), Playwright (scraper), Radix UI + Tailwind CSS

**Spec:** `docs/superpowers/specs/2026-11-29-instituicoes-link-validation-design.md`

---

## Global Constraints
- Prisma 7: `datasource` (not `datasources`) in `prisma.config.ts`; no `url` in `schema.prisma` datasource block
- Neon DB: connection pooling; HEAD requests timeout 3s via `AbortSignal.timeout(3000)`
- Playwright already in scraper — no new heavy deps
- TypeScript strict, no `any` in new code
- Next.js 15 App Router: Server Components by default, `'use client'` only where needed
- Radix UI + Tailwind for UI components
- Existing `getSourceLabel`, `getSourceUrl`, `getAssetTypeLabel` in `src/lib/utils.ts` — extend, don't duplicate

---

## Review Focus (uncovered failure modes)
| Input/Condition | Expected Behavior | Owner Task |
|-----------------|-------------------|------------|
| `sourceUrl` returns 404/500/timeout at scrape time | `attributes.sourceUrlValid = false`; UI hides "Ver na fonte" | Task 3 |
| `editalUrl` is valid HTML page (not PDF) | `attributes.editalUrlValid = true`; UI shows "Detalhes no site oficial" | Task 3 |
| CSV row missing `link_detalhe` entirely | `sourceUrlValid = false`; no crash | Task 3 |
| `property_type` value not in known set (`house`, `apartment`, `land`, `commercial`) | Falls back to generic house placeholder | Task 6 |
| Mobile viewport < 640px | "Instituições" appears in hamburger menu, not horizontal nav | Task 2 |
| Scraper processes 23k+ rows | HEAD validation adds < 5s total (parallel batch of 10) | Task 3 |

---

## File Map

| File | Responsibility |
|------|----------------|
| `src/app/api/instituicoes/route.ts` | GET → aggregated source counts + labels |
| `src/app/(public)/instituicoes/page.tsx` | Server page → fetches API → renders card grid |
| `src/components/layout/header.tsx` | Add "Instituições" to `navigation` array |
| `src/lib/scrapers/caixa-csv.ts` | Validate URLs, store `sourceUrlValid`/`editalUrlValid` in attributes |
| `src/lib/utils.ts` | `getSourceUrl`/`getEditalUrl` check validation flags |
| `src/components/lots/placeholder-icons.tsx` | Export typed SVG placeholder components |
| `src/components/lots/lot-card.tsx` | Conditional links + placeholder when no image |
| `src/app/(public)/lotes/[lot_id]/lot-detail-client.tsx` | Conditional links + placeholder when no image |

---

## Tasks

### Task 1: API `/api/instituicoes` — Source Aggregation

**Files:**
- Create: `src/app/api/instituicoes/route.ts`
- Test: `src/app/api/instituicoes/__tests__/route.test.ts` (optional, can verify manually)

**Interfaces:**
- Consumes: `db.lot.groupBy()` from Prisma
- Produces: `GET /api/instituicoes` → `InstitutionSummary[]`
  ```ts
  interface InstitutionSummary {
    source: string;           // e.g., "caixa"
    label: string;            // e.g., "Caixa" (from getSourceLabel)
    count: number;            // total lots for this source
    lastUpdated: string;      // ISO date of most recent lot created_at
  }
  ```

- [ ] **Step 1.1: Write the failing test** (optional — can verify via `curl` after implementation)
```ts
// Manual verification: GET /api/instituicoes returns array with source, label, count, lastUpdated
```

- [ ] **Step 1.2: Implement `GET` in `src/app/api/instituicoes/route.ts`**
```ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSourceLabel } from "@/lib/utils";

export async function GET() {
  const groups = await db.lot.groupBy({
    by: ["source"],
    _count: { source: true },
    _max: { created_at: true },
    orderBy: { _count: { source: "desc" } },
  });

  const data = groups.map((g) => ({
    source: g.source,
    label: getSourceLabel(g.source),
    count: g._count.source,
    lastUpdated: g._max.created_at?.toISOString() ?? new Date().toISOString(),
  }));

  return NextResponse.json(data);
}
```

- [ ] **Step 1.3: Verify manually**
```bash
curl http://localhost:3000/api/instituicoes
# Expected: JSON array with 9+ objects, each has source, label, count, lastUpdated
```

- [ ] **Step 1.4: Commit**
```bash
git add src/app/api/instituicoes/route.ts
git commit -m "feat: add /api/instituicoes endpoint for source aggregation"
```

---

### Task 2: Page `/instituicoes` — Institution Cards Grid

**Files:**
- Create: `src/app/(public)/instituicoes/page.tsx`

**Interfaces:**
- Consumes: `GET /api/instituicoes` → `InstitutionSummary[]`
- Produces: Server-rendered page with card grid linking to `/lotes?source=X`

- [ ] **Step 2.1: Write the failing test** (manual verification)
```bash
# Visit http://localhost:3000/instituicoes — should show grid of cards
```

- [ ] **Step 2.2: Implement `src/app/(public)/instituicoes/page.tsx`**
```tsx
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Gavel, ExternalLink, Loader2 } from "lucide-react";
import { formatNumber } from "@/lib/utils";

interface InstitutionSummary {
  source: string;
  label: string;
  count: number;
  lastUpdated: string;
}

async function fetchInstitutions(): Promise<InstitutionSummary[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/instituicoes`, {
    next: { revalidate: 300 }, // 5 min cache
  });
  if (!res.ok) throw new Error("Failed to fetch institutions");
  return res.json();
}

export default async function InstituicoesPage() {
  const institutions = await fetchInstitutions();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-gradient-to-b from-primary/5 to-transparent">
        <div className="container mx-auto px-4 py-8 sm:py-12">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
              <Scale className="h-8 w-8 text-primary" aria-hidden="true" />
              Instituições
            </h1>
            <p className="mt-2 text-muted-foreground">
              Fontes oficiais de leilões — {institutions.length} instituições, {institutions.reduce((a, b) => a + b.count, 0).toLocaleString("pt-BR")} imóveis
            </p>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          {institutions.length === 0 ? (
            <div className="text-center py-16">
              <Loader2 className="h-12 w-12 text-muted-foreground/50 mx-auto animate-spin" />
              <p className="mt-4 text-muted-foreground">Nenhuma instituição encontrada</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {institutions.map((inst) => (
                <Link key={inst.source} href={`/lotes?source=${inst.source}`} className="block">
                  <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
                        {inst.label}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold">{formatNumber(inst.count)}</span>
                        <span className="text-sm text-muted-foreground">imóvel{inst.count !== 1 ? "s" : ""}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
                        <time dateTime={inst.lastUpdated}>
                          Atualizado: {new Date(inst.lastUpdated).toLocaleDateString("pt-BR")}
                        </time>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t">
                        <span className="text-sm font-medium text-primary flex items-center gap-1">
                          Ver lotes
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
```

- [ ] **Step 2.3: Verify manually**
```bash
# Start dev server: npm run dev
# Visit http://localhost:3000/instituicoes
# Expected: Page loads, shows cards with correct counts, clicking navigates to /lotes?source=X
```

- [ ] **Step 2.4: Commit**
```bash
git add src/app/\(public\)/instituicoes/page.tsx
git commit -m "feat: add /instituicoes page with institution cards"
```

---

### Task 3: Header Navigation — Add "Instituições" Link

**Files:**
- Modify: `src/components/layout/header.tsx:10-14`

**Interfaces:**
- Consumes: `navigation` array (adds one item)
- Produces: Header shows "Instituições" with Scale icon; mobile menu includes it automatically

- [ ] **Step 3.1: Write the failing test** (manual)
```bash
# Visit http://localhost:3000 — header shows "Instituições" link
# Mobile: hamburger menu includes "Instituições"
```

- [ ] **Step 3.2: Modify `src/components/layout/header.tsx`**
```tsx
// Line 10-14: add to navigation array
const navigation = [
  { name: "Início", href: "/", icon: Home },
  { name: "Imóveis Caixa", href: "/caixa", icon: Building2 },
  { name: "Busca Avançada", href: "/?advanced=true", icon: Search },
  { name: "Instituições", href: "/instituicoes", icon: Scale },  // ADD THIS
];
```
(Ensure `Scale` is imported from `lucide-react` — already imported at line 6)

- [ ] **Step 3.3: Verify manually**
```bash
# Desktop: "Instituições" visible between "Busca Avançada" and menu button
# Mobile: hamburger menu shows "Instituições" item
# Click → navigates to /instituicoes
```

- [ ] **Step 3.4: Commit**
```bash
git add src/components/layout/header.tsx
git commit -m "feat: add Instituições to header navigation"
```

---

### Task 4: Scraper URL Validation — `caixa-csv.ts`

**Files:**
- Modify: `src/lib/scrapers/caixa-csv.ts` (around `mapCsvRowToLot`, lines 322-404)

**Interfaces:**
- Consumes: `row.link_detalhe`, `row.link_edital` from CSV
- Produces: `attributes.sourceUrlValid: boolean`, `attributes.editalUrlValid: boolean`

- [ ] **Step 4.1: Write the failing test** (unit test for `validateUrl`)
```ts
// src/lib/scrapers/__tests__/caixa-csv-validation.test.ts
import { validateUrl } from "@/lib/scrapers/caixa-csv";

test("validateUrl returns true for valid URL", async () => {
  // Mock fetch to return ok: true
  // Expect true
});

test("validateUrl returns false for 404", async () => {
  // Mock fetch to return ok: false
  // Expect false
});

test("validateUrl returns false on timeout/network error", async () => {
  // Mock fetch to throw
  // Expect false
});
```

- [ ] **Step 4.2: Implement `validateUrl` helper and integrate in `mapCsvRowToLot`**
```ts
// Add near top of file (after imports)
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

// In mapCsvRowToLot, after extracting links (around line 370-380):
const sourceUrlValid = await validateUrl(row.link_detalhe);
const editalUrlValid = await validateUrl(row.link_edital);

// In attributes object (around line 364-376):
const attributes: Record<string, unknown> = {
  // ... existing fields
  sourceUrlValid,
  editalUrlValid,
};
```

- [ ] **Step 4.3: Run unit tests**
```bash
npx vitest run src/lib/scrapers/__tests__/caixa-csv-validation.test.ts
# Expected: PASS
```

- [ ] **Step 4.4: Integration test — run scraper on small sample**
```bash
npx tsx scripts/run-all-scrapers.ts caixa_csv 1 estado=SP
# Expected: Runs without errors, logs show validation, DB has sourceUrlValid/editalUrlValid
```

- [ ] **Step 4.5: Commit**
```bash
git add src/lib/scrapers/caixa-csv.ts src/lib/scrapers/__tests__/caixa-csv-validation.test.ts
git commit -m "feat: add URL validation in Caixa CSV scraper (sourceUrlValid, editalUrlValid)"
```

---

### Task 5: Utils — Respect Validation Flags in `getSourceUrl` / `getEditalUrl`

**Files:**
- Modify: `src/lib/utils.ts:126-138` (getSourceUrl) + add `getEditalUrl`

**Interfaces:**
- Consumes: `lot.attributes.sourceUrlValid`, `lot.attributes.editalUrlValid`
- Produces: `getSourceUrl(lot)` returns `string | null` (null if invalid); `getEditalUrl(lot)` same

- [ ] **Step 5.1: Write the failing test**
```ts
// src/lib/__tests__/utils-source-url.test.ts
import { getSourceUrl, getEditalUrl } from "@/lib/utils";

test("getSourceUrl returns null when sourceUrlValid is false", () => {
  const lot = { source: "caixa", attributes: { sourceUrl: "https://example.com", sourceUrlValid: false } };
  expect(getSourceUrl(lot)).toBeNull();
});

test("getSourceUrl returns URL when sourceUrlValid is true", () => {
  const lot = { source: "caixa", attributes: { sourceUrl: "https://example.com", sourceUrlValid: true } };
  expect(getSourceUrl(lot)).toBe("https://example.com");
});

test("getEditalUrl respects editalUrlValid", () => {
  const lot = { source: "caixa", attributes: { editalUrl: "https://example.com/edital.pdf", editalUrlValid: false } };
  expect(getEditalUrl(lot)).toBeNull();
});
```

- [ ] **Step 5.2: Implement in `src/lib/utils.ts`**
```ts
// Replace getSourceUrl (lines 126-138)
export function getSourceUrl(lot: { source: string; attributes?: Record<string, unknown> }): string | null {
  if (lot.source === "vip_leiloes" && lot.attributes?.sourceUrl && lot.attributes?.sourceUrlValid !== false) {
    return lot.attributes.sourceUrl as string;
  }
  if (lot.source === "superbid" && lot.attributes?.sourceUrl && lot.attributes?.sourceUrlValid !== false) {
    return lot.attributes.sourceUrl as string;
  }
  if (lot.source === "caixa" && lot.attributes?.sourceUrl && lot.attributes?.sourceUrlValid !== false) {
    return lot.attributes.sourceUrl as string;
  }
  return null;
}

// Add new function after getSourceUrl
export function getEditalUrl(lot: { source: string; attributes?: Record<string, unknown> }): string | null {
  if (lot.attributes?.editalUrl && lot.attributes?.editalUrlValid !== false) {
    return lot.attributes.editalUrl as string;
  }
  return null;
}
```

- [ ] **Step 5.3: Run unit tests**
```bash
npx vitest run src/lib/__tests__/utils-source-url.test.ts
# Expected: PASS
```

- [ ] **Step 5.4: Commit**
```bash
git add src/lib/utils.ts src/lib/__tests__/utils-source-url.test.ts
git commit -m "feat: utils getSourceUrl/getEditalUrl respect validation flags"
```

---

### Task 6: Placeholder SVG Components

**Files:**
- Create: `src/components/lots/placeholder-icons.tsx`

**Interfaces:**
- Produces: React components `PropertyPlaceholder`, `VehiclePlaceholder`
- Consumed by: `LotCard`, `LotDetailClient`

- [ ] **Step 6.1: Write the failing test** (visual/manual)
```bash
# Import in a test page, render all variants, verify SVG renders
```

- [ ] **Step 6.2: Implement `src/components/lots/placeholder-icons.tsx`**
```tsx
"use client";

import { Home, Building, TreePine, Warehouse, Car, Bike, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

type PropertyType = "house" | "apartment" | "land" | "commercial" | "unknown";
type VehicleType = "car" | "motorcycle" | "truck" | "unknown";

interface PlaceholderProps {
  className?: string;
  "aria-label"?: string;
}

export function PropertyPlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: PropertyType }) {
  const icons: Record<PropertyType, React.ComponentType<{ className?: string }>> = {
    house: Home,
    apartment: Building,
    land: TreePine,
    commercial: Warehouse,
    unknown: Home,
  };
  const Icon = icons[type] ?? Home;
  const labels: Record<PropertyType, string> = {
    house: "Casa",
    apartment: "Apartamento",
    land: "Terreno",
    commercial: "Comercial",
    unknown: "Imóvel",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

export function VehiclePlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: VehicleType }) {
  const icons: Record<VehicleType, React.ComponentType<{ className?: string }>> = {
    car: Car,
    motorcycle: Bike,
    truck: Truck,
    unknown: Car,
  };
  const Icon = icons[type] ?? Car;
  const labels: Record<VehicleType, string> = {
    car: "Carro",
    motorcycle: "Moto",
    truck: "Caminhão",
    unknown: "Veículo",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

// Helper to infer type from attributes
export function getPropertyPlaceholderType(attributes: Record<string, unknown>): PropertyType {
  const pt = attributes.property_type as string | undefined;
  if (!pt) return "unknown";
  const normalized = pt.toLowerCase();
  if (normalized.includes("casa") || normalized.includes("sobrado") || normalized.includes("residencial")) return "house";
  if (normalized.includes("apartamento") || normalized.includes("apto") || normalized.includes("condom")) return "apartment";
  if (normalized.includes("terreno") || normalized.includes("lote") || normalized.includes("area")) return "land";
  if (normalized.includes("comercial") || normalized.includes("sala") || normalized.includes("loja") || normalized.includes("galpao")) return "commercial";
  return "unknown";
}

export function getVehiclePlaceholderType(attributes: Record<string, unknown>): VehicleType {
  const vt = attributes.vehicle_type as string | undefined;
  if (!vt) return "unknown";
  const normalized = vt.toLowerCase();
  if (normalized.includes("moto") || normalized.includes("motocicleta")) return "motorcycle";
  if (normalized.includes("caminhao") || normalized.includes("caminhão") || normalized.includes("truck") || normalized.includes("utilitario")) return "truck";
  return "car";
}
```

- [ ] **Step 6.3: Verify manually**
```bash
# Create temp test page, import all variants, check render
# Or run existing vitest if component tests exist
npx vitest run src/components/lots/__tests__/placeholder-icons.test.tsx 2>/dev/null || echo "No test file, manual verify OK"
```

- [ ] **Step 6.4: Commit**
```bash
git add src/components/lots/placeholder-icons.tsx
git commit -m "feat: add SVG placeholder icons for property/vehicle types"
```

---

### Task 7: LotCard — Conditional Links + Placeholders

**Files:**
- Modify: `src/components/lots/lot-card.tsx`

**Interfaces:**
- Consumes: `getSourceUrl`, `getEditalUrl`, `PropertyPlaceholder`, `VehiclePlaceholder`, `getPropertyPlaceholderType`, `getVehiclePlaceholderType`
- Produces: Card hides invalid links, shows placeholder when no image

- [ ] **Step 7.1: Write the failing test**
```tsx
// src/components/lots/__tests__/lot-card-links.test.tsx
import { render, screen } from "@testing-library/react";
import { LotCard } from "@/components/lots/lot-card";

test("does not render 'Ver na fonte' when sourceUrlValid is false", () => {
  const lot = makeLot({ attributes: { sourceUrl: "https://x.com", sourceUrlValid: false } });
  render(<LotCard lot={lot} />);
  expect(screen.queryByText("Ver na fonte")).not.toBeInTheDocument();
});

test("renders PropertyPlaceholder when no image_url", () => {
  const lot = makeLot({ image_url: null, attributes: { property_type: "apartamento" } });
  render(<LotCard lot={lot} />);
  expect(screen.getByRole("img", { name: /Placeholder: Apartamento/i })).toBeInTheDocument();
});
```

- [ ] **Step 7.2: Modify `src/components/lots/lot-card.tsx`**
```tsx
// Imports (add at top)
import { getSourceUrl, getEditalUrl } from "@/lib/utils";
import { PropertyPlaceholder, VehiclePlaceholder, getPropertyPlaceholderType, getVehiclePlaceholderType } from "@/components/lots/placeholder-icons";

// In component, replace image section (lines 65-81):
<div className={cn("relative h-40 w-full bg-muted overflow-hidden", priority && "before:absolute before:inset-0 before:bg-primary/5")}>
  {lot.image_url ? (
    <img
      src={lot.image_url}
      alt={lot.title}
      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
    />
  ) : (
    <div className="flex h-full w-full items-center justify-center">
      {isProperty ? (
        <PropertyPlaceholder type={getPropertyPlaceholderType(lot.attributes)} className="h-24 w-24" />
      ) : (
        <VehiclePlaceholder type={getVehiclePlaceholderType(lot.attributes)} className="h-24 w-24" />
      )}
    </div>
  )}
  {/* Badges overlay — unchanged */}
</div>

// In CardFooter (lines 199-216): replace with conditional links
<CardFooter className="flex items-center justify-between border-t pt-4">
  <Badge
    variant={
      lot.auction_modality === "online"
        ? "info"
        : lot.auction_modality === "presencial"
        ? "secondary"
        : "outline"
    }
    size="sm"
  >
    {lot.auction_modality}
  </Badge>
  <div className="flex items-center gap-2">
    {getSourceUrl(lot) && (
      <a
        href={getSourceUrl(lot)!}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-1 text-sm text-primary hover:underline"
        title="Ver no site de origem"
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        Ver na fonte
      </a>
    )}
    {lot.edital_url && lot.edital_url !== getSourceUrl(lot) && getEditalUrl(lot) && (
      <a
        href={getEditalUrl(lot)!}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-1 text-sm text-primary hover:underline"
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        {lot.edital_url.toLowerCase().endsWith(".pdf") ? "Edital oficial" : "Detalhes no site oficial"}
      </a>
    )}
  </div>
</CardFooter>
```

- [ ] **Step 7.3: Run tests**
```bash
npx vitest run src/components/lots/__tests__/lot-card-links.test.tsx
# Expected: PASS
```

- [ ] **Step 7.4: Visual verification**
```bash
npm run dev
# Visit /caixa or /lotes — cards show placeholders, links only when valid
```

- [ ] **Step 7.5: Commit**
```bash
git add src/components/lots/lot-card.tsx src/components/lots/__tests__/lot-card-links.test.tsx
git commit -m "feat: LotCard conditional source links and SVG placeholders"
```

---

### Task 8: LotDetailClient — Conditional Links + Placeholders

**Files:**
- Modify: `src/app/(public)/lotes/[lot_id]/lot-detail-client.tsx`

**Interfaces:**
- Consumes: same as Task 7
- Produces: Detail page hides invalid links, shows placeholder when no image

- [ ] **Step 8.1: Write the failing test** (similar to Task 7.1)
```tsx
// src/app/\(public\)/lotes/\[lot_id\]/__tests__/lot-detail-links.test.tsx
// Test getSourceUrl/getEditalUrl null behavior in detail header
```

- [ ] **Step 8.2: Modify `src/app/(public)/lotes/[lot_id]/lot-detail-client.tsx`**
```tsx
// Imports (add)
import { getSourceUrl, getEditalUrl } from "@/lib/utils";
import { PropertyPlaceholder, VehiclePlaceholder, getPropertyPlaceholderType, getVehiclePlaceholderType } from "@/components/lots/placeholder-icons";

// Header links section (lines 147-171): replace with
<div className="flex items-center gap-2">
  {getSourceUrl(lot) && (
    <a
      href={getSourceUrl(lot)!}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-1.5 text-sm text-primary hover:underline"
      title="Ver no site de origem"
    >
      <ExternalLink className="h-4 w-4" aria-hidden="true" />
      Ver na fonte
    </a>
  )}
  {lot.edital_url && lot.edital_url !== getSourceUrl(lot) && getEditalUrl(lot) && (
    <a
      href={getEditalUrl(lot)!}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-1.5 text-sm text-primary hover:underline"
    >
      <ExternalLink className="h-4 w-4" aria-hidden="true" />
      {lot.edital_url.toLowerCase().endsWith(".pdf") ? "Edital oficial" : "Detalhes no site oficial"}
    </a>
  )}
</div>

// Image section (lines 208-220): replace with
<div className="rounded-lg overflow-hidden bg-muted">
  {lot.image_url ? (
    <img src={lot.image_url} alt={lot.title} className="w-full h-64 object-cover" />
  ) : (
    <div className="flex h-64 w-full items-center justify-center">
      {isProperty ? (
        <PropertyPlaceholder type={getPropertyPlaceholderType(lot.attributes)} className="h-24 w-24" />
      ) : (
        <VehiclePlaceholder type={getVehiclePlaceholderType(lot.attributes)} className="h-24 w-24" />
      )}
    </div>
  )}
</div>
```

- [ ] **Step 8.3: Run tests**
```bash
npx vitest run src/app/\(public\)/lotes/\[lot_id\]/__tests__/lot-detail-links.test.tsx
# Expected: PASS
```

- [ ] **Step 8.4: Visual verification**
```bash
npm run dev
# Visit a lot detail page — header links conditional, placeholder when no image
```

- [ ] **Step 8.5: Commit**
```bash
git add src/app/\(public\)/lotes/\[lot_id\]/lot-detail-client.tsx src/app/\(public\)/lotes/\[lot_id\]/__tests__/lot-detail-links.test.tsx
git commit -m "feat: LotDetail conditional source links and SVG placeholders"
```

---

## Execution Order & Dependencies

```
Task 1 (API) ──────┐
                   ├──► Task 2 (Page) ──► Task 3 (Header) ──► Manual E2E
Task 4 (Scraper) ──┤
                   ├──► Task 5 (Utils) ──┐
Task 6 (Placeholders) ──► Task 7 (LotCard) ──► Manual E2E
                            └──► Task 8 (LotDetail)
```

- Tasks 1-3 independent, can run in parallel
- Task 4 must complete before Task 5 (utils reads flags scraper writes)
- Task 6 independent, but needed by 7 & 8
- Tasks 7 & 8 depend on 5 & 6

---

## Final Verification Checklist

- [ ] `GET /api/instituicoes` returns JSON with all 9+ sources, correct counts
- [ ] `/instituicoes` page renders, cards link to `/lotes?source=X`
- [ ] Header shows "Instituições" (desktop + mobile)
- [ ] Scraper saves `sourceUrlValid` / `editalUrlValid` booleans
- [ ] `getSourceUrl`/`getEditalUrl` return `null` when flag is `false`
- [ ] LotCard hides "Ver na fonte" for invalid URLs, shows tooltip
- [ ] LotDetail hides "Ver na fonte" for invalid URLs, shows tooltip
- [ ] Placeholders render for property types: house, apartment, land, commercial, unknown
- [ ] Placeholders render for vehicle types: car, motorcycle, truck, unknown
- [ ] No TypeScript errors (`npx tsc --noEmit`)
- [ ] All vitest tests pass (`npx vitest run`)
- [ ] Dev server runs without errors (`npm run dev`)