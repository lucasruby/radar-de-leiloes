# Glossário - Radar de Leilões

**Regra**: Um nome único para cada conceito, em todas as camadas (banco, API, frontend, documentação).  
**Convenção**: snake_case em inglês para campos de domínio. Sem conversão (ex: `appraisal_value`, não `appraisalValue` nem `valor_avaliacao`).

---

## Domínio

| Conceito | Nome Único | Tipo | Descrição |
|---|---|---|---|
| Lote | `lot` / `lot_id` | String (CUID) | Identificador único do lote |
| Tipo de ativo | `asset_type` | Enum: `property` \| `vehicle` | Imóvel ou veículo |
| Fonte | `source` | Enum: `caixa` \| `detran` \| `receita` \| `tribunal` | Origem dos dados |
| Avaliação | `appraisal_value` | Decimal(15,2) | Valor de avaliação oficial |
| Valor mínimo | `minimum_bid` | Decimal(15,2) | Lance mínimo aceito |
| Desconto % | `discount_pct` | Decimal(5,2) | % calculado: `(1 - minimum_bid/appraisal_value) * 100` |
| Data do leilão | `auction_date` | DateTime | Data/hora do leilão |
| Modalidade | `auction_modality` | Enum: `online` \| `presencial` \| `misto` | |
| Edital (URL) | `edital_url` | String | Link para edital oficial |
| Edital (PDF local) | `edital_pdf_path` | String | Caminho do PDF em /public/editais/ |
| Imagem | `image_url` | String | Foto principal do lote |
| Atributos específicos | `attributes` | JSON | Campos polimórficos por `asset_type` |
| Payload bruto | `raw_payload` | JSON | Dado original da fonte para reprocessamento |

### Atributos por tipo (`attributes` JSON)

**Imóvel** (`asset_type = 'property'`):
```json
{
  "area_m2": 120.5,
  "bedrooms": 3,
  "parking_spaces": 2,
  "property_type": "apartment" | "house" | "land" | "commercial",
  "occupancy_status": "free" | "occupied" | "unknown"
}
```

**Veículo** (`asset_type = 'vehicle'`):
```json
{
  "brand": "Fiat",
  "model": "Argo",
  "year": 2022,
  "mileage": 15000,
  "plate_ending": "5",
  "condition": "good" | "fair" | "poor" | "unknown"
}
```

---

## Análise de Edital

| Conceito | Nome Único | Tipo | Descrição |
|---|---|---|---|
| Análise | `edital_analysis` / `analysis_id` | String (CUID) | |
| Hash do PDF | `pdf_sha256` | String (64 hex) | Chave do cache |
| Ônus e dívidas | `liens_and_debts` | JSON | `{ condominium: 5000, iptu: 2000, other: [] }` |
| Situação jurídica | `legal_status` | JSON | `{ occupancy: 'occupied', lawsuits: [], restrictions: [] }` |
| Custo total estimado | `estimated_total_cost` | Decimal(15,2) | minimum_bid + ônus estimados |
| Veredito | `verdict` | Enum: `recommend` \| `caution` \| `avoid` | |
| Nota de oportunidade | `opportunity_score` | Int (0-100) | Calculado por código (determinístico) |
| Justificativa | `score_rationale` | Text | Texto do LLM explicando a nota |
| Modelo | `model` | String | Ex: `claude-3-haiku-20240307` |
| Tokens entrada | `tokens_in` | Int | |
| Tokens saída | `tokens_out` | Int | |

---

## Usuário e Autenticação

| Conceito | Nome Único | Tipo | Descrição |
|---|---|---|---|
| Usuário | `user` / `user_id` | String (CUID) | |
| Email | `email` | String (unique) | Login |
| Hash da senha | `password_hash` | String | bcrypt |
| Nome | `name` | String | |

### Preferências (`UserPreference`)

| Campo | Tipo | Descrição |
|---|---|---|
| `asset_type` | String? | `property` \| `vehicle` \| null |
| `states` | String[] | UFs de interesse (ex: `["SP", "RJ"]`) |
| `min_price` | Decimal? | Preço mínimo para alertas |
| `max_price` | Decimal? | Preço máximo para alertas |

---

## Eventos de Uso (`UsageEvent`)

| Campo | Tipo | Descrição |
|---|---|---|
| `event_id` | String (CUID) | |
| `user_id` | String | FK para User |
| `event_type` | String | Atualmente apenas `edital_analysis` |
| `lot_id` | String | FK para Lot |
| `created_at` | DateTime | |

---

## Interface (UI Vocabulary)

| Termo PT | Termo EN (código) | Uso |
|---|---|---|
| Busca | `search` | Página principal, hook `useSearch` |
| Filtros | `filters` | Componente `LotFilters` |
| Cards de lote | `lot_card` / `LotCard` | Componente de exibição |
| Grade de lotes | `lot_grid` / `LotGrid` | Lista com paginação |
| Detalhe do lote | `lot_detail` | Página `/lotes/[lot_id]` |
| Nota de oportunidade | `score_gauge` / `ScoreGauge` | Componente visual 0-100 |
| Analisar com IA | `analyze_edital` | Botão/ação no detalhe |
| Estado vazio | `empty_state` / `EmptyState` | Componente reutilizável |
| Carregamento esqueleto | `skeleton` / `Skeleton` | Componente reutilizável |
| Perfil | `profile` | Página `/perfil` |
| Login | `login` | Página `/login` |
| Cadastro | `register` | Página `/cadastro` |

---

## API Routes

| Rota | Método | Descrição |
|---|---|---|
| `/api/lots` | GET | Busca com filtros, ordenação, paginação |
| `/api/lots/[lot_id]/analysis` | POST | Análise de edital (autenticado) |
| `/api/auth/[...nextauth]` | GET/POST | Auth.js v5 |
| `/api/me/preferences` | GET/PUT | Preferências do usuário logado |

---

## Variáveis de Ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Sim | PostgreSQL pooled (Neon) |
| `DIRECT_URL` | Sim | PostgreSQL direto (migrações) |
| `AUTH_SECRET` | Sim | Chave Auth.js (32+ chars) |
| `ANTHROPIC_API_KEY` | Sim | Chave API Anthropic |
| `AI_MODEL` | Não | Modelo IA (default: `claude-3-haiku-20240307`) |
| `NODE_ENV` | Não | `development` \| `production` |

---

## Referências de Arquivo

| Arquivo | Conteúdo |
|---|---|
| `prisma/schema.prisma` | Schema do banco (fonte de verdade dos modelos) |
| `src/lib/env.ts` | Validação Zod das env vars |
| `src/lib/db.ts` | Cliente Prisma singleton |
| `src/lib/scoring.ts` | Fórmula da nota de oportunidade |
| `src/lib/ai/schema.ts` | Schemas Zod da resposta do LLM |
| `src/lib/tokens.ts` | Design tokens (fonte única) |
| `tailwind.config.ts` | Derivado de `tokens.ts` |