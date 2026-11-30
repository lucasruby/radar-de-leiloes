# Design: Aba Instituições + Validação de Links de Fonte

**Data**: 2026-11-29  
**Status**: Aprovado para implementação

---

## Intent & Why
- Usuário pediu "aba das instituições" para navegar por fonte (Caixa, DETRAN, VIP, etc.)
- Links "Ver na fonte" / "Ver edital oficial" falham silenciosamente quando URL inválida
- CSV Caixa não tem imagens → precisa placeholder honesto

---

## Goals
1. Página `/instituicoes` listando todas as fontes com contagem real de lotes
2. Header com link "Instituições" visível (desktop + mobile)
3. Validação de `sourceUrl` e `editalUrl` no momento do save (scraper)
4. UI esconde links inválidos com tooltip explicativo
5. Placeholder SVG determinístico por tipo de imóvel quando sem foto

## Non-Goals
- Scraping de imagens de sites das instituições
- Validação client-side em tempo real (custo UX)
- Dashboard admin para gerenciar fontes

## Anti-Goals
- Inventar URLs falsas quando original falha
- Mostrar link quebrado ao usuário

---

## Approaches Considered

### Instituições
| | A. Estática | B. Dinâmica (escolhida) | C. Dropdown |
|---|---|---|---|
| Dados reais | ❌ | ✅ | ✅ (parcial) |
| Escalável | ✅ | ✅ | ⚠️ |
| UX consistente c/ `/caixa` | ❌ | ✅ | ❌ |

### Validação Links
| | A. Save-time (escolhida) | B. Lazy client | C. Cron job |
|---|---|---|---|
| Bloqueia scraper | ⚠️ (HEAD rápido) | ✅ | ✅ |
| Dados sempre frescos | ✅ | ✅ | ❌ (lag) |
| Complexidade | Baixa | Média | Média |

**Híbrido A+C**: Valida no save + job semanal p/ links que apodrecem.

### Placeholders
| | 1. SVG por tipo (escolhida) | 2. Street View | 3. Unsplash |
|---|---|---|---|
| Zero dependência | ✅ | ❌ | ❌ |
| Honesto (não finge foto real) | ✅ | ❌ | ❌ |
| Carregamento instantâneo | ✅ | ❌ | ❌ |

---

## Implementation Plan

### 1. API `/api/instituicoes` (GET)
- `db.lot.groupBy({ by: ['source'], _count: true, orderBy: { _count: { source: 'desc' } } })`
- Retorna: `{ source, label, count, lastUpdated }` por fonte

### 2. Página `/instituicoes`
- Server component → chama API → renderiza grid de cards
- Card: ícone/logo, label (`getSourceLabel`), contagem, badge "X imóveis", link `/lotes?source=X`
- Estados vazios amigáveis

### 3. Header (`header.tsx`)
- Adicionar `{ name: "Instituições", href: "/instituicoes", icon: Scale }` ao array `navigation`
- Mobile: entra no menu hambúrguer automaticamente

### 4. Scraper Caixa (`caixa-csv.ts`)
- Em `mapCsvRowToLot`: após extrair `link_detalhe` e `link_edital`
- `async function validateUrl(url: string): Promise<boolean>` → `fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(3000) }).then(r => r.ok).catch(() => false)`
- Salvar em `attributes.sourceUrlValid` / `attributes.editalUrlValid`

### 5. Utils (`utils.ts`)
- `getSourceUrl(lot)` → retorna `null` se `attributes.sourceUrlValid === false`
- `getEditalUrl(lot)` → retorna `null` se `attributes.editalUrlValid === false`

### 6. LotCard / LotDetail
- Link "Ver na fonte" só renderiza se `getSourceUrl(lot)` truthy
- Tooltip "Link da fonte indisponível" se `attributes.sourceUrlValid === false`
- Placeholder SVG em `components/lots/placeholder-icons.tsx`:
  - `PropertyPlaceholder({ type: 'house' | 'apartment' | 'land' | 'commercial' })`
  - `VehiclePlaceholder({ type: 'car' | 'motorcycle' | 'truck' })`
  - Usados quando `!image_url`

### 7. Script validação periódica (opcional, fase 2)
- `scripts/validate-source-urls.ts` → roda via cron semanal
- Atualiza `attributes.sourceUrlValid` / `editalUrlValid` em lote

---

## Files to Create/Modify

| File | Action |
|------|--------|
| `src/app/(public)/instituicoes/page.tsx` | Create |
| `src/app/api/instituicoes/route.ts` | Create |
| `src/components/layout/header.tsx` | Modify (add nav item) |
| `src/lib/scrapers/caixa-csv.ts` | Modify (add URL validation) |
| `src/lib/utils.ts` | Modify (check `sourceUrlValid`) |
| `src/components/lots/lot-card.tsx` | Modify (conditional links + placeholder) |
| `src/app/(public)/lotes/[lot_id]/lot-detail-client.tsx` | Modify (conditional links + placeholder) |
| `src/components/lots/placeholder-icons.tsx` | Create |

---

## Constraints
- Prisma 7: `datasource` (não `datasources`) no `prisma.config.ts`
- Neon DB: connection pooling, timeouts curtos (3s para HEAD)
- Playwright já usado no scraper — não adicionar dependências pesadas
- TypeScript strict, Next.js 15 App Router

---

## Acceptance Criteria
1. Acessar `/instituicoes` → vê 9+ cards com contagens corretas
2. Clicar card "Caixa" → vai para `/lotes?source=caixa` com resultados
3. Header mostra "Instituições" entre "Busca Avançada" e menu mobile
4. Lote Caixa com `link_detalhe` inválido → não mostra "Ver na fonte", mostra tooltip
5. Lote sem `image_url` → mostra SVG placeholder correspondente ao tipo
6. Scraper roda sem erros, salva `sourceUrlValid` boolean