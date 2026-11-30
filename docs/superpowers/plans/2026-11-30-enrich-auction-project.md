# Enrich Auction Project Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the auction platform richer in information: local image caching/proxy, VIP-style event pages, rich multi-category cards, complete asset type support, and security hardening.

**Architecture:** Four independent workstreams that can run in parallel: (A) Image Pipeline — download/cache/optimize images, serve via secure proxy API; (B) Event/Leilão Pages — group lots by auction event with VIP-style UX; (C) Rich Cards & Multi-Category Support — complete UI for all 7 asset types (property, vehicle, electronics, jewelry, furniture, sports, watches); (D) Security Hardening — CSP, rate limiting, Zod validation, HTML sanitization, image proxy security.

**Tech Stack:** Next.js 15 (App Router), TypeScript, Prisma/PostgreSQL, Playwright, Tailwind CSS, Radix UI, Lucide React, Zod, Sharp (image optimization), DOMPurify.

**Spec:** This plan implements the enrichment vision discussed in the brainstorming session.

## Global Constraints

- Node 20+, Next.js 15.5.29, React 18.3.1
- Prisma 7.10.1 with PostgreSQL
- Playwright for scrapers (headless Chromium)
- Tailwind CSS + Radix UI primitives
- All new API routes must use Zod validation
- All external links must use `rel="noopener noreferrer"`
- No `<a>` inside `<Link>` or `<a>` (hydration error)
- Image proxy must validate Content-Type, size limit (10MB), strip EXIF
- CSP: `default-src 'self'; img-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';`

## Review Focus

1. **Image proxy SSRF** — requests to `localhost`/`127.0.0.1`/`169.254.x.x`/`10.x.x.x`/`172.16-31.x.x`/`192.168.x.x` must be blocked
2. **HTML injection in descriptions** — raw HTML from scrapers must be sanitized before render (DOMPurify)
3. **Rate limit bypass** — API rate limits must be per-IP with Redis/in-memory store, not bypassable via headers
4. **Image cache poisoning** — cached filenames must be content-hashed, not URL-based
5. **Missing asset type fallbacks** — unknown `asset_type` values must render gracefully (not crash)

---

### Task 1: Image Pipeline — Core Library Integration

**Files:**
- Modify: `src/lib/scrapers/caixa-real-scraper.ts` — integrate ImageHandler
- Modify: `src/lib/scrapers/vip-leiloes.ts` — integrate ImageHandler
- Modify: `src/lib/scrapers/sodre-santoro.ts` — integrate ImageHandler
- Modify: `src/lib/scrapers/superbid-api.ts` — integrate ImageHandler
- Modify: `src/lib/scrapers/freitas-leiloes.ts` — integrate ImageHandler
- Modify: `src/lib/scrapers/zuk.ts` — integrate ImageHandler
- Modify: `src/lib/scrapers/receita-federal-scraper.ts` — integrate ImageHandler

**Interfaces:**
- Consumes: `ImageHandler` from `src/lib/scrapers/universal/image-handler.ts`
- Produces: Scrapers save `image_url` (primary) + `attributes.allImages` (array of local cached paths)

- [ ] **Step 1: Write failing test for ImageHandler integration**

```typescript
// tests/lib/scrapers/image-handler.integration.test.ts
import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

test("ImageHandler downloads and caches image from URL", async () => {
  const handler = new ImageHandler({ cacheDir: ".test-cache/images" });
  const result = await handler.downloadImage("https://example.com/test.jpg");
  expect(result).not.toBeNull();
  expect(result).toContain(".test-cache/images/");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/lib/scrapers/image-handler.integration.test.ts`
Expected: FAIL (ImageHandler not yet integrated in scrapers)

- [ ] **Step 3: Integrate ImageHandler in each scraper**

In each scraper's `saveLotToDb` / equivalent: after extracting image URLs, call `imageHandler.processImages(urls, page)` and store returned local paths in `attributes.allImages` and first as `image_url`.

- [ ] **Step 4: Run scraper smoke test**

Run: `npm run scrape:caixa:real` (with small maxPages)
Expected: Images downloaded to `.cache/images/`, DB has local paths

- [ ] **Step 5: Commit**

```bash
git add src/lib/scrapers/*-scraper.ts tests/lib/scrapers/image-handler.integration.test.ts
git commit -m "feat(images): integrate ImageHandler in all scrapers"
```

---

### Task 2: Image Proxy API — Secure Serving

**Files:**
- Create: `src/app/api/images/route.ts` — GET proxy with validation
- Create: `src/lib/images/proxy.ts` — core proxy logic (SSRF protection, validation)
- Modify: `src/middleware.ts` — add CSP headers

**Interfaces:**
- Consumes: `ImageHandler` cache, `sharp` for on-the-fly optimization
- Produces: `GET /api/images?url=<encoded>&w=800&q=80&f=webp` → image response with cache headers

- [ ] **Step 1: Write failing test for image proxy**

```typescript
// tests/app/api/images/proxy.test.ts
import { GET } from "@/app/api/images/route";

test("proxy blocks localhost URLs (SSRF protection)", async () => {
  const req = new Request("http://localhost/api/images?url=http://localhost:3000/secret");
  const res = await GET(req);
  expect(res.status).toBe(400);
});

test("proxy serves cached image with correct headers", async () => {
  // setup: put test image in cache
  const req = new Request("http://localhost/api/images?url=https://example.com/test.jpg");
  const res = await GET(req);
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toMatch(/^image\//);
  expect(res.headers.get("cache-control")).toContain("public");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/app/api/images/proxy.test.ts`
Expected: FAIL (route doesn't exist)

- [ ] **Step 3: Implement proxy route with SSRF protection**

```typescript
// src/lib/images/proxy.ts
const BLOCKED_IPS = [
  /^127\./, /^10\./, /^172\.(1[6-9]|2[0-9]|3[0-1])\./, /^192\.168\./, /^169\.254\./, /^::1$/, /^fe80::/
];
function isBlockedHost(hostname: string): boolean { ... }
```

Route: validate URL, check cache, fetch if missing (with timeout, size limit, Content-Type validation), optimize with Sharp, serve with `Cache-Control: public, max-age=31536000, immutable`.

- [ ] **Step 4: Add CSP headers in middleware**

```typescript
// src/middleware.ts
response.headers.set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';");
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- tests/app/api/images/proxy.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/api/images/route.ts src/lib/images/proxy.ts src/middleware.ts tests/app/api/images/proxy.test.ts
git commit -m "feat(images): secure image proxy API with SSRF protection and CSP"
```

---

### Task 3: Frontend — Gallery Components & Proxy Integration

**Files:**
- Create: `src/components/lots/image-gallery.tsx` — thumbnail strip + main view + lightbox
- Create: `src/components/lots/image-thumbnail.tsx` — single thumbnail
- Modify: `src/components/lots/lot-card.tsx` — use proxy URL, show first image
- Modify: `src/components/lots/lot-detail-client.tsx` — integrate ImageGallery
- Modify: `src/lib/utils.ts` — `getImageProxyUrl(lot)` helper

**Interfaces:**
- Consumes: `lot.image_url`, `lot.attributes.allImages` (local paths)
- Produces: Proxy URLs like `/api/images?url=${encodeURIComponent(localPath)}`

- [ ] **Step 1: Write failing test for image gallery**

```typescript
// tests/components/lots/image-gallery.test.tsx
import { render, screen } from "@testing-library/react";
import { ImageGallery } from "@/components/lots/image-gallery";

test("renders main image and thumbnails", () => {
  render(<ImageGallery images={["/img1.jpg", "/img2.jpg"]} />);
  expect(screen.getByAltText("Imagem 1")).toBeInTheDocument();
  expect(screen.getAllByRole("img")).toHaveLength(3); // main + 2 thumbs
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/components/lots/image-gallery.test.tsx`
Expected: FAIL (component doesn't exist)

- [ ] **Step 3: Implement ImageGallery component**

Features: main image (400x300), thumbnail strip (60x60), click thumb → swap main, keyboard nav (arrows), click main → lightbox (full screen), lazy load, error fallback to placeholder.

- [ ] **Step 4: Update LotCard to use proxy URL**

Replace `lot.image_url` with `getImageProxyUrl(lot)` in `<img src={...} />`.

- [ ] **Step 5: Update LotDetailClient to use ImageGallery**

Replace single image div with `<ImageGallery images={lot.attributes.allImages || [lot.image_url].filter(Boolean)} />`.

- [ ] **Step 6: Run test to verify it passes**

Run: `npm test -- tests/components/lots/image-gallery.test.tsx`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/components/lots/image-gallery.tsx src/components/lots/image-thumbnail.tsx src/components/lots/lot-card.tsx src/components/lots/lot-detail-client.tsx src/lib/utils.ts tests/components/lots/image-gallery.test.tsx
git commit -m "feat(images): gallery component, proxy integration, thumbnails"
```

---

### Task 4: Event/Leilão Pages — VIP Style

**Files:**
- Create: `src/app/(public)/leiloes/[eventoId]/page.tsx` — server component, fetches event + lots
- Create: `src/app/(public)/leiloes/[eventoId]/event-client.tsx` — client component with tabs/filters
- Create: `src/components/events/event-header.tsx` — comitente, datas, status, modalidade
- Create: `src/components/events/event-lots-grid.tsx` — filtered grid for this event
- Create: `src/components/events/event-breadcrumbs.tsx` — Home > Leilões > [Evento]
- Modify: `src/lib/scrapers/vip-leiloes.ts` — ensure `eventoId`, `eventoTitulo`, `comitente`, `dataPrimeiroLeilao`, `dataSegundoLeilao`, `tipo` saved in `attributes`
- Modify: `src/app/api/lots/route.ts` — add `eventoId` filter support

**Interfaces:**
- Consumes: `Lot` with `attributes.eventoId`, `attributes.eventoTitulo`, `attributes.comitente`, etc.
- Produces: Route `/leiloes/{eventoId}` showing all lots from that auction event

- [ ] **Step 1: Write failing test for event page**

```typescript
// tests/app/(public)/leiloes/event-page.test.tsx
import { render, screen } from "@testing-library/react";
import { EventPageClient } from "@/app/(public)/leiloes/[eventoId]/event-client";

test("shows event header with comitente and dates", () => {
  render(<EventPageClient event={mockEvent} lots={mockLots} />);
  expect(screen.getByText("Comitente:")).toBeInTheDocument();
  expect(screen.getByText("1º Leilão:")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/app/(public)/leiloes/event-page.test.tsx`
Expected: FAIL (page doesn't exist)

- [ ] **Step 3: Implement event page server component**

Fetch event info from first lot's attributes, fetch all lots with same `eventoId`, pass to client component.

- [ ] **Step 4: Implement client components**

EventHeader: comitente logo, título, tipo (Judicial/Extrajudicial/Venda Direta), status, datas 1º/2º leilão, modalidade, localização.
EventLotsGrid: same as LotGrid but with event-scoped filters (categoria, faixa de preço).
EventBreadcrumbs: `Home / Leilões / {eventoTitulo}`.

- [ ] **Step 5: Add eventoId filter to API**

`src/app/api/lots/route.ts`: accept `eventoId` query param, filter `where.attributes.path(['eventoId']).equals(eventoId)`.

- [ ] **Step 6: Run test to verify it passes**

Run: `npm test -- tests/app/(public)/leiloes/event-page.test.tsx`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/app/(public)/leiloes/[eventoId]/* src/components/events/* src/app/api/lots/route.ts tests/app/(public)/leiloes/event-page.test.tsx
git commit -m "feat(events): VIP-style event/leilão pages with header, breadcrumbs, scoped grid"
```

---

### Task 5: Rich Cards & Multi-Category Support — Complete Asset Types

**Files:**
- Modify: `src/lib/utils.ts` — complete `getAssetTypeLabel`, `getAssetTypeIcon`
- Modify: `src/components/lots/placeholder-icons.tsx` — add 5 missing placeholders
- Modify: `src/components/lots/lot-card.tsx` — render category badge, type-specific attributes
- Modify: `src/components/lots/lot-detail-client.tsx` — render type-specific attribute sections
- Modify: `src/components/lots/lot-filters.tsx` — add category filter chips

**Interfaces:**
- Consumes: `asset_type` values: `property`, `vehicle`, `electronics`, `jewelry`, `furniture`, `sports`, `watches`, `other`
- Produces: Correct labels, icons, placeholders, attribute renderers per type

- [ ] **Step 1: Write failing test for asset type labels**

```typescript
// tests/lib/utils/asset-types.test.ts
import { getAssetTypeLabel, getAssetTypeIcon } from "@/lib/utils";

test("returns correct label for all 8 types", () => {
  expect(getAssetTypeLabel("electronics")).toBe("Eletrônicos");
  expect(getAssetTypeLabel("jewelry")).toBe("Joias e Relógios");
  expect(getAssetTypeLabel("furniture")).toBe("Móveis e Eletros");
  expect(getAssetTypeLabel("sports")).toBe("Esportes e Lazer");
  expect(getAssetTypeLabel("watches")).toBe("Relógios de Luxo");
  expect(getAssetTypeLabel("other")).toBe("Outros");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/lib/utils/asset-types.test.ts`
Expected: FAIL (labels return raw type)

- [ ] **Step 3: Complete getAssetTypeLabel + getAssetTypeIcon**

Add cases for all 8 types. Icons: Laptop, Gem, Sofa, Dumbbell, Watch, Package.

- [ ] **Step 4: Add missing placeholders**

Create `ElectronicsPlaceholder` (Laptop), `JewelryPlaceholder` (Gem), `FurniturePlaceholder` (Sofa), `SportsPlaceholder` (Dumbbell), `WatchesPlaceholder` (Watch). Update `getPropertyPlaceholderType`/`getVehiclePlaceholderType` → new `getAssetPlaceholder(type, attributes)`.

- [ ] **Step 5: Update LotCard & LotDetailClient**

LotCard: show category badge (color-coded), render type-specific attrs (e.g., electronics: brand/model/condition; jewelry: material/carats/cert; furniture: material/dimensions; sports: type/brand; watches: brand/model/movement).

LotDetailClient: dedicated attribute sections per type (like current property/vehicle).

- [ ] **Step 6: Add category filter chips to LotFilters**

Visual chips: "Imóveis", "Veículos", "Eletrônicos", "Joias", "Móveis", "Esportes", "Relógios", "Outros" — multi-select.

- [ ] **Step 7: Run test to verify it passes**

Run: `npm test -- tests/lib/utils/asset-types.test.ts`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/lib/utils.ts src/components/lots/placeholder-icons.tsx src/components/lots/lot-card.tsx src/components/lots/lot-detail-client.tsx src/components/lots/lot-filters.tsx tests/lib/utils/asset-types.test.ts
git commit -m "feat(categories): complete 8 asset types — labels, icons, placeholders, attrs, filters"
```

---

### Task 6: Security Hardening — Rate Limit, Validation, Sanitization

**Files:**
- Create: `src/lib/security/rate-limit.ts` — in-memory/Redis rate limiter
- Create: `src/lib/security/validation.ts` — Zod schemas for all API inputs
- Create: `src/lib/security/sanitize.ts` — DOMPurify wrapper for HTML
- Modify: `src/app/api/lots/route.ts` — apply rate limit + Zod validation
- Modify: `src/app/api/scrapers/*/route.ts` — apply rate limit + Zod validation
- Modify: `src/app/api/lots/[lot_id]/analysis/route.ts` — apply rate limit + Zod validation
- Modify: `src/components/lots/lot-detail-client.tsx` — sanitize description HTML
- Modify: `src/components/lots/lot-card.tsx` — sanitize description HTML
- Modify: `next.config.mjs` — add security headers

**Interfaces:**
- Consumes: Request objects, raw HTML from DB
- Produces: Rate-limited responses (429), validated inputs, sanitized HTML output

- [ ] **Step 1: Write failing test for rate limiter**

```typescript
// tests/lib/security/rate-limit.test.ts
import { rateLimit } from "@/lib/security/rate-limit";

test("allows up to limit requests per window", async () => {
  const limiter = rateLimit({ max: 5, windowMs: 60000 });
  for (let i = 0; i < 5; i++) {
    const res = await limiter.check("127.0.0.1");
    expect(res.allowed).toBe(true);
  }
  const res = await limiter.check("127.0.0.1");
  expect(res.allowed).toBe(false);
  expect(res.retryAfter).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/lib/security/rate-limit.test.ts`
Expected: FAIL (module doesn't exist)

- [ ] **Step 3: Implement rate limiter**

In-memory Map with sliding window. Key: IP (from `x-forwarded-for` or `socket.remoteAddress`). Export `rateLimit(config)` returning `{ check(key): Promise<{allowed, retryAfter}> }`.

- [ ] **Step 4: Implement Zod validation schemas**

```typescript
// src/lib/security/validation.ts
export const lotsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  q: z.string().max(200).optional(),
  asset_type: z.enum(["property","vehicle","electronics","jewelry","furniture","sports","watches","other"]).optional(),
  state: z.string().length(2).optional(),
  min_price: z.coerce.number().positive().optional(),
  max_price: z.coerce.number().positive().optional(),
  sort: z.enum(["discount_desc","price_asc","price_desc","date_asc","date_desc","newest"]).default("discount_desc"),
  source: z.string().optional(),
  eventoId: z.string().optional(),
});
```

- [ ] **Step 5: Implement HTML sanitization**

```typescript
// src/lib/security/sanitize.ts
import DOMPurify from "isomorphic-dompurify";
export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: ["p","br","b","i","u","strong","em","ul","ol","li"], ALLOWED_ATTR: [] });
}
```

Apply in `LotDetailClient` and `LotCard` where `description` renders.

- [ ] **Step 6: Apply to all API routes**

Wrap handlers: `const parsed = schema.safeParse(params); if (!parsed.success) return 400; await rateLimit.check(ip);`

- [ ] **Step 7: Add security headers in next.config.mjs**

```javascript
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npm test -- tests/lib/security/rate-limit.test.ts`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add src/lib/security/* src/app/api/**/route.ts src/components/lots/*.tsx next.config.mjs tests/lib/security/rate-limit.test.ts
git commit -m "feat(security): rate limiting, Zod validation, HTML sanitization, security headers"
```

---

### Task 7: Database Migration — New Fields for Events & Images

**Files:**
- Create: `prisma/migrations/xxx_add_event_image_fields/migration.sql`
- Modify: `prisma/schema.prisma` — add `eventoId` index, `allImages` JSON field (already in attributes)

**Interfaces:**
- Consumes: Existing Lot model
- Produces: Index on `attributes.eventoId` for fast event-scoped queries

- [ ] **Step 1: Add index to schema**

```prisma
// prisma/schema.prisma
model Lot {
  // ...
  @@index([source, asset_type])
  @@index([attributes(keys: ["eventoId"])])  // PostgreSQL JSONB index
}
```

- [ ] **Step 2: Generate and run migration**

Run: `npm run db:migrate` (name: `add_event_image_indexes`)
Expected: Migration created and applied

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "chore(db): add JSONB index for eventoId on lots"
```

---

### Task 8: End-to-End Smoke Test

**Files:**
- Create: `tests/e2e/enrichment.spec.ts` — Playwright test covering full flow

**Interfaces:**
- Consumes: Running dev server, seeded DB
- Produces: Verification that all features work together

- [ ] **Step 1: Write E2E test**

```typescript
// tests/e2e/enrichment.spec.ts
import { test, expect } from "@playwright/test";

test("home page loads with lots showing proxy images", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-testid="lot-card"]').first()).toBeVisible();
  const img = page.locator('[data-testid="lot-card"] img').first();
  await expect(img).toHaveAttribute("src", /\/api\/images\?url=/);
});

test("event page shows header, breadcrumbs, lots grid", async ({ page }) => {
  await page.goto("/leiloes/test-event-id");
  await expect(page.locator("text=Comitente:")).toBeVisible();
  await expect(page.locator("text=1º Leilão:")).toBeVisible();
  await expect(page.locator('[data-testid="lot-card"]')).toHaveCountGreaterThan(0);
});

test("lot detail shows gallery with thumbnails", async ({ page }) => {
  await page.goto("/lotes/existing-lot-id");
  await expect(page.locator('[data-testid="image-gallery"]')).toBeVisible();
  await expect(page.locator('[data-testid="thumbnail"]')).toHaveCountGreaterThan(1);
});

test("category filters work for all 8 types", async ({ page }) => {
  await page.goto("/?asset_type=electronics");
  await expect(page.locator('[data-testid="lot-card"]')).toHaveCountGreaterThan(0);
  // repeat for each type
});
```

- [ ] **Step 2: Run E2E test**

Run: `npm run test:e2e -- tests/e2e/enrichment.spec.ts`
Expected: PASS (after dev server running with seeded data)

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/enrichment.spec.ts
git commit -m "test(e2e): enrichment smoke tests for images, events, categories, security"
```

---

## Execution Order Recommendation

| Phase | Tasks | Can Parallelize |
|-------|-------|-----------------|
| 1. Foundation | 1 (ImageHandler in scrapers), 7 (DB index) | Yes |
| 2. Core APIs | 2 (Image Proxy), 6 (Security libs) | Yes |
| 3. Frontend | 3 (Gallery + Proxy), 4 (Event Pages), 5 (Categories) | Yes (independent components) |
| 4. Integration | 8 (E2E) | After all above |

**Recommended execution:** Subagent-driven — each task to a fresh subagent, reviewer verifies before next phase. Tasks 1, 2, 6, 7 first (in parallel), then 3, 4, 5 (in parallel), then 8.