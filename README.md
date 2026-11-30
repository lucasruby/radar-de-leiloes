# Radar de Leilões

Busca unificada de imóveis e veículos em leilões (Caixa, DETRAN, Receita Federal, Tribunais) com análise de editais via IA.

## Stack

- **Framework**: Next.js 15 (App Router) + TypeScript strict
- **UI**: Tailwind CSS + shadcn/ui (Radix UI)
- **Banco**: PostgreSQL (Neon) + Prisma ORM
- **Auth**: Auth.js v5 (NextAuth) Credentials + bcryptjs
- **IA**: Anthropic SDK (Claude Haiku) + Zod validation
- **PDF**: unpdf para extração de texto
- **Testes**: Vitest (unit) + Playwright (E2E)

## Pré-requisitos

- Node.js 20+
- Conta no [Neon](https://neon.tech) (PostgreSQL serverless)
- Chave API da [Anthropic](https://console.anthropic.com)

## Instalação

```bash
# 1. Clone e instale dependências
cd radar-de-leiloes
npm install

# 2. Configure variáveis de ambiente
cp .env.example .env
# Edite .env com suas credenciais (ver seção abaixo)

# 3. Configure o banco de dados
npx prisma migrate dev --name init

# 4. Popule com dados de exemplo
npm run db:seed

# 5. Inicie o servidor de desenvolvimento
npm run dev
```

Acesse: http://localhost:3000

## Variáveis de Ambiente (.env)

```env
# Banco de dados Neon
DATABASE_URL="postgresql://user:pass@ep-xxx.us-east-1.aws.neon.tech/db?sslmode=require"
DIRECT_URL="postgresql://user:pass@ep-xxx.us-east-1.aws.neon.tech/db?sslmode=require"

# Auth.js
AUTH_SECRET="sua-chave-secreta-de-32-caracteres-minimo"
# Gere com: openssl rand -base64 32

# Anthropic (IA)
ANTHROPIC_API_KEY="sk-ant-api03-xxxxxxxxxxxxxxxxxxxxxxxx"
AI_MODEL="claude-3-haiku-20240307"  # ou claude-3-5-sonnet-20241022

NODE_ENV="development"
```

## Scripts Disponíveis

```bash
npm run dev          # Servidor dev (porta 3000)
npm run build        # Build de produção
npm run start        # Servidor de produção
npm run lint         # ESLint

# Banco de dados
npm run db:generate  # Gera Prisma Client
npm run db:push      # Push schema (sem migração)
npm run db:migrate   # Roda migrações
npm run db:seed      # Popula banco com dados mockados
npm run db:studio    # Abre Prisma Studio

# Testes
npm run test         # Vitest (unitários)
npm run test:watch   # Vitest watch mode
npm run test:e2e     # Playwright (E2E)

# UI Kit (componentes)
npm run ui-kit       # Dev server na porta 3001 para /ui-kit
```

## Estrutura do Projeto

```
radar-de-leiloes/
├── prisma/
│   ├── schema.prisma      # Schema do banco
│   └── seed.ts            # Seed com dados Caixa/DETRAN
├── public/editais/        # PDFs de editais (exemplo-caixa.pdf)
├── docs/GLOSSARY.md       # Glossário único de nomes
├── src/
│   ├── app/
│   │   ├── (public)/      # Rotas públicas (busca, detalhe)
│   │   ├── (auth)/        # Login, cadastro
│   │   ├── perfil/        # Perfil do usuário (protegido)
│   │   ├── api/
│   │   │   ├── lots/              # GET busca + filtros
│   │   │   ├── lots/[id]/analysis # POST análise IA (auth)
│   │   │   ├── auth/[...nextauth] # Auth.js
│   │   │   └── me/preferences     # Preferências (auth)
│   │   ├── ui-kit/        # Página de componentes
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── providers.tsx
│   ├── components/
│   │   ├── ui/            # Button, Input, Badge, Card, Skeleton, EmptyState
│   │   └── lots/          # LotCard, LotFilters, LotGrid, ScoreGauge
│   ├── lib/
│   │   ├── tokens.ts      # Design tokens (fonte única)
│   │   ├── utils.ts       # Helpers (formatação, cores, etc)
│   │   ├── env.ts         # Validação Zod das env vars
│   │   ├── db.ts          # Prisma singleton
│   │   ├── auth.ts        # Config Auth.js
│   │   ├── scoring.ts     # Fórmula da nota (determinística)
│   │   └── ai/            # analyzer, pdf, schema, prompt
│   └── tests/
│       ├── unit/          # Vitest (scoring)
│       └── e2e/           # Playwright (busca, detalhe)
├── .env.example
├── tailwind.config.ts
├── next.config.mjs
├── tsconfig.json
├── package.json
└── README.md
```

## Fluxo Principal

1. **Busca** (`/`) — Filtros por tipo, estado, preço, palavra-chave; ordenação; paginação; URL compartilhável
2. **Detalhe** (`/lotes/[id]`) — Dados completos, link edital oficial, botão "Analisar com IA"
3. **Análise** (POST `/api/lots/[id]/analysis`) — Requer login; extrai texto do PDF; chama LLM; valida Zod; calcula nota por código; cache por hash do PDF; registra UsageEvent
4. **Perfil** (`/perfil`) — Preferências para alertas futuros (asset_type, estados, faixa de preço)

## Nota de Oportunidade (0-100)

Calculada **deterministicamente por código** (não pelo LLM):

| Componente | Peso | Descrição |
|------------|------|-----------|
| Desconto | 40pts | Linear até 30%, depois desacelera |
| Ocupação | 25pts | Livre=25, Desconhecido=12, Ocupado=0 |
| Ônus | 20pts | % do valor estimado (20% ônus = 0pts) |
| Liquidez | 15pts | Alta=15, Média=10, Baixa=5 |

**Veredito**: ≥70 Recomendado | 40-69 Atenção | <40 Não recomendado

O LLM apenas extrai fatos (ônus, ocupação, ações judiciais) e escreve a justificativa textual.

## Dados de Seed

- **32 imóveis** formato Caixa (matrícula, modalidade, ocupação, valores)
- **7 veículos** formato DETRAN (RENAVAM, chassi, km, condição)
- **12 lotes** com PDF local (`/editais/exemplo-caixa.pdf`) para teste de análise
- **Usuário demo**: `demo@radarleiloes.com` / `demo123456`

## UI Kit

Acesse `/ui-kit` (ou `npm run ui-kit`) para ver todos os componentes com seus estados:
- Cores (light/dark)
- Botões (variantes, tamanhos, loading, disabled)
- Inputs (com erro, helper, disabled)
- Badges (variantes, tamanhos, interativos)
- Cards, Skeletons, Empty States
- Score Gauge (circular e horizontal)
- Tipografia, espaçamento, bordas, sombras

## Testes

```bash
# Unitários (fórmula da nota)
npm run test

# E2E (caminho feliz da busca)
npm run test:e2e
```

## Deploy (Vercel)

1. Conecte o repositório no Vercel
2. Configure as variáveis de ambiente
3. O build roda `prisma generate` automaticamente
4. Para migrações: `npx prisma migrate deploy` no pipeline de deploy

## Próximos Passos (Ciclo 2)

- [ ] Scraping real Caixa + DETRAN
- [ ] OAuth (Google)
- [ ] Alertas por email (cron + preferências)
- [ ] Calculadora de custos completa (ITBI, cartório, comissão)
- [ ] Radar de Re-leilão
- [ ] PWA / App nativo

## Licença

MIT