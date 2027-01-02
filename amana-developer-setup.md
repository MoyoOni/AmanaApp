# Amana Nigeria – Developer Setup Guide

**Version:** 1.0
**Date:** May 2026
**Owner:** Engineering Lead
**Audience:** Engineers (new and returning), DevOps, QA

---

## 1. Prerequisites

| Tool | Minimum Version | Notes |
|------|----------------|-------|
| Node.js | 20 LTS | Use `nvm` or `fnm` to manage versions |
| pnpm | 9.x | `npm install -g pnpm` |
| Docker | 24+ | Docker Desktop on Mac/Windows |
| Docker Compose | v2 plugin | Bundled with Docker Desktop |
| PostgreSQL | 15+ | Via Docker (recommended) or local install |
| Redis | 7+ | Via Docker (recommended) |
| Git | 2.40+ | Any recent version |

> **macOS:** Install Xcode Command Line Tools first: `xcode-select --install`
> **Windows:** Use WSL2 with Ubuntu 22.04+; run all commands inside WSL.

---

## 2. Repository Setup

```bash
# If cloning an existing remote repository:
git clone git@github.com:<YOUR_GITHUB_ORG>/<YOUR_REPO_NAME>.git
cd <YOUR_REPO_NAME>

# OR, if initializing this project from scratch locally:
git init

# Install all workspace dependencies
pnpm install
```

### Monorepo Structure
```
amana-app/
├── apps/
│   ├── web/          # Buyer/Agent PWA (Next.js)
│   ├── admin/        # Admin Command Center (React/Vite)
│   └── api/          # Backend API (NestJS)
├── packages/
│   ├── ui/           # Shared component library
│   ├── core/         # Domain types, enums, DTOs, Zod schemas
│   └── config/       # Env schema, feature flags
├── infra/            # IaC (Terraform / manifests)
├── scripts/          # DB migrations helpers, one-off scripts
├── docs/             # Project documentation (BRD, PRD, etc.)
├── CLAUDE.md
├── docker-compose.yml
└── pnpm-workspace.yaml
```

---

## 3. Environment Variables

Copy the example env files before starting:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

### Backend (`apps/api/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `NODE_ENV` | ✅ | `development` / `staging` / `production` |
| `PORT` | ✅ | API port (default `3001`) |
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `REDIS_URL` | ✅ | Redis connection string |
| `JWT_SECRET` | ✅ | Access token signing secret (32+ chars) |
| `JWT_REFRESH_SECRET` | ✅ | Refresh token signing secret (32+ chars) |
| `JWT_EXPIRES_IN` | ✅ | Access token TTL (e.g., `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | ✅ | Refresh token TTL (e.g., `7d`) |
| `S3_ENDPOINT` | ✅ | S3-compatible storage endpoint |
| `S3_ACCESS_KEY` | ✅ | Storage access key |
| `S3_SECRET_KEY` | ✅ | Storage secret key |
| `S3_BUCKET` | ✅ | Default bucket name |
| `PAYSTACK_SECRET_KEY` | ⬜ Local optional | Paystack secret — use test key in dev. Also checks the signature on Paystack's messages |
| `RESEND_API_KEY` | ⬜ Local optional | Email. Without it, messages only show in the app, and password reset links are written to the API log |
| `EMAIL_FROM` | ⬜ Local optional | The sender, on a web address confirmed with Resend |
| `TERMII_API_KEY` | ⬜ Local optional | SMS |
| `TERMII_BASE_URL` | ⬜ Local optional | Your account's own address, from the Termii dashboard |
| `TERMII_SENDER_ID` | ⬜ Local optional | The approved sender name |
| `SENTRY_DSN` | ⬜ Staging/Prod | Error tracking |
| `LOG_LEVEL` | ⬜ | `debug` / `info` / `warn` / `error` |

> **Never commit `.env` files.** They are in `.gitignore`. Use a secrets manager or team password vault for shared credentials.

### Frontend (`apps/web/.env.local`)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_API_URL` | ✅ | Backend API base URL |
| `NEXT_PUBLIC_APP_ENV` | ✅ | `development` / `staging` / `production` |
| `NEXT_PUBLIC_SENTRY_DSN` | ⬜ | Error tracking (staging/prod) |

---

## 4. Local Development with Docker

All backing services (PostgreSQL, Redis, SeaweedFS for files) can be started with Docker Compose:

```bash
# Start all services (DB, Redis, file storage)
docker compose up -d

# Verify services are running
docker compose ps
```

### Default ports
| Service | Port | Local URL |
|---------|------|-----------|
| PostgreSQL | 5432 | `postgresql://postgres:postgres@localhost:5432/amana_dev` |
| Redis | 6379 | `redis://localhost:6379` |
| File storage (S3-compatible) | 9000 | `http://localhost:9000` |

---

## 5. Database Setup

```bash
# Run migrations
pnpm --filter api db:migrate

# Seed development data (fake buyers, vendors, requests)
pnpm --filter api db:seed

# Reset and reseed
pnpm --filter api db:reset
```

> Migrations live in `apps/api/src/db/migrations/`. Always create new migration files — never hand-edit existing migrations that have been run on staging or prod.

---

## 6. Running the Apps

```bash
# Run everything (web and API) concurrently
pnpm dev

# Run individual apps
pnpm --filter web dev       # http://localhost:3000
pnpm --filter api dev       # http://localhost:3001
```

### Useful dev URLs
| App | URL | Notes |
|-----|-----|-------|
| Buyer PWA | http://localhost:3000 | Buyer/Agent flows |
| Admin pages | http://localhost:3000/admin/dashboard | Requires Admin/Finance role |
| API | http://localhost:3001 | REST API |
| API Health | http://localhost:3001/api/v1/health | Health check |
| API Docs | http://localhost:3001/api/docs | Swagger/OpenAPI (dev only) |

---

## 7. Test Accounts (Local Seed)

After seeding, these accounts are available:

| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Admin | admin@amana.ng | `devpass123` | Full access |
| Finance | finance@amana.ng | `devpass123` | Finance module only |
| Buyer | buyer@test.ng | `devpass123` | Standard buyer |
| Vendor | vendor@test.ng | `devpass123` | Vendor portal |
| Agent | agent@test.ng | `devpass123` | Agent mode |

---

## 8. Running Tests

```bash
# Unit tests (all)
pnpm test

# Unit tests for one package
pnpm --filter api test

# Run a specific test file
pnpm --filter api test -- src/modules/auth/auth.service.spec.ts

# The whole buying flow, from sign-up to payout (requires Docker services running).
# It creates its own database, amana_e2e, and replaces Paystack and the file storage.
pnpm test:e2e

# Coverage report
pnpm --filter api test:cov
```

### Coverage target
- Critical services (payments, escrow, requests, quotes): **≥ 80% line + branch coverage**
- Utility/config modules: best-effort

---

## 9. Linting & Type Checking

```bash
# Lint all packages
pnpm lint

# Lint and auto-fix
pnpm lint:fix

# TypeScript type check (no emit)
pnpm typecheck
```

CI enforces zero lint errors and zero type errors on every PR. Fix these locally before pushing.

---

## 10. CI/CD Pipeline

GitHub Actions runs on every push and PR:

1. **Lint** – ESLint + Prettier check
2. **Typecheck** – `tsc --noEmit`
3. **Unit Tests** – Jest/Vitest with coverage
4. **Buying Flow Test** – `pnpm test:e2e`, against a temporary Postgres and Redis
5. **Build** – build all apps
6. **Deploy to Staging** – on merge to `main`
7. **Manual Gate** – required before deploy to Production

> PRs require: all CI checks green + at least one peer approval.

### Configuring the Production Approval Gate (GitHub UI)
To ensure the `deploy-production` job halts for manual review (Launch Readiness E11):
1. Go to your GitHub Repository **Settings** > **Environments**.
2. Click **New environment** and name it exactly `production`.
3. Under **Environment protection rules**, check **Required reviewers**.
4. Add the Engineering Lead, DevOps Lead, or Founders as the designated reviewer(s).
5. Click **Save protection rules**.

*The CI pipeline will now automatically pause after a successful staging deployment and wait for a human to click "Review deployments" before altering the live production infrastructure.*

---

## 11. Branch & PR Conventions

| Branch | Purpose |
|--------|---------|
| `main` | Production-ready code; deploys to staging on merge |
| `release/*` | Release candidates for production deploy |
| `feat/*` | New features |
| `fix/*` | Bug fixes |
| `chore/*` | Non-functional changes (deps, config, docs) |

**Commit format:** Conventional Commits (see `CLAUDE.md`).

**PR size:** Keep PRs focused. One logical change per PR. Large features should be broken into stacked PRs.

---

## 12. Adding a New API Module

1. Scaffold: `pnpm --filter api g module <name>` (NestJS CLI).
2. Add to `apps/api/src/app.module.ts`.
3. Create entity in `apps/api/src/modules/<name>/<name>.entity.ts`.
4. Add migration: `pnpm --filter api db:migration:create <name>`.
5. Register DTO types in `packages/core/src/dtos/<name>/`.
6. Write unit + integration tests before the PR.

---

## 13. Environments

| Environment | Purpose | Access |
|-------------|---------|--------|
| Local | Individual dev machines | Any engineer |
| Staging | UAT, integration testing, demos | Engineering + Product + QA |
| Production | Live platform | Restricted — deploy via CI only |

Staging is production-like. Test all new flows on staging before requesting a production deploy. Never use production credentials locally.

---

## 14. Troubleshooting

**Docker services not starting:**
```bash
docker compose down -v && docker compose up -d
```

**Migration errors:**
```bash
pnpm --filter api db:migrate:status   # see pending migrations
pnpm --filter api db:migrate:down     # roll back last migration
```

**Port conflicts:**
Check `docker compose ps` and `lsof -i :3000` (or the conflicting port). Stop whatever's using it.

**pnpm install fails:**
```bash
pnpm store prune && pnpm install
```

**Node version mismatch:**
```bash
nvm use    # reads .nvmrc at repo root
```

---

## 15. Getting Help

- Architecture questions → `amana-technical-architecture.md`
- Business rules → `amana-brd.md` / `amana-prd.md`
- Design/UX → `amana-drd.md`
- Ops flows → `amana-operations-runbooks.md`
- Testing standards → `amana-qa-strategy.md`
- Claude context/rules → `CLAUDE.md`
