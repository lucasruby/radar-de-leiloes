# SDD ledger — plan: C:/Users/Lucas/meu_projeto/radar-de-leiloes/docs/superpowers/plans/2026-11-27-fase2-viability-calculator.md

## Global Constraints (from plan)
- All monetary values in Decimal (Prisma) / number (TypeScript) with 2 decimal places
- Calculations deterministic, no LLM, fully transparent
- UI: Slide-over panel (desktop) / bottom sheet (mobile) using Radix Dialog/Sheet
- Presets: Conservador (20%), Moderado (30%), Agressivo (40%)
- Default costs: ITBI 2.5%, Registro R$ 3.000, Comissão 5%
- ITBI rate configurable per municipality (default 2.5%)
- All new code must pass `npm run build` (TypeScript strict + ESLint)
- Follow existing patterns in codebase (scoring.ts, lot-card.tsx, API routes)

## Review Focus
1. Negative/zero appraisal value → Should handle gracefully, show N/A not crash
2. Missing cost fields → Should default to 0, not break calculation
3. Very high discount (>100%) → Clamp to 100%, show warning
4. Mobile viewport → Slide-over must be usable on 375px width
5. Multiple scenarios per lot → User can save/load multiple named scenarios

## Task Status
- Task 1: Database Schema - LotViability Model — COMPLETE (commits pending)
- Task 2: Core Calculation Library — COMPLETE (commits pending)
- Task 3: API Routes - CRUD for LotViability — COMPLETE (commits pending)
- Task 4: React Components - Viability Calculator UI — COMPLETE (commits pending)
- Task 5: Zod Validation Schemas — COMPLETE (commits pending)
- Task 6: Tests & Verification — COMPLETE (commits pending)
- Task 7: Integration with Existing Scrapers — COMPLETE (commits pending)