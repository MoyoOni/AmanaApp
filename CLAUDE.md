# CLAUDE.md – Amana Nigeria

## Project
Amana is a **managed procurement marketplace** for Nigerian SMEs, contractors, and institutions (churches, clinics, schools). It operates in high-friction categories: construction, AV/sound, solar/power, and retail fit-outs. Amana acts as Merchant of Record — not a listings marketplace. Trust, escrow, and documentation are the core value proposition.

Full context: `amana-brd.md`, `amana-prd.md`, `amana-technical-architecture.md`, `amana-drd.md`.

---

## Stack
- **Frontend:** Next.js (React, TypeScript) — PWA, offline-aware
- **Admin UI:** React (TypeScript) — internal Command Center
- **Backend:** Node.js (NestJS or Express), TypeScript, REST `/api/v1/...`
- **DB:** PostgreSQL (primary), Redis (cache/session)
- **Storage:** S3-compatible (PDFs, images, delivery docs)
- **Auth:** JWT + refresh tokens, RBAC
- **Notifications:** Email (SendGrid-like) + SMS (Twilio-like)
- **Payments:** Paystack or Flutterwave
- **Infra:** Docker, container orchestration, GitHub Actions CI/CD

---

## Commands
```bash
pnpm dev                          # start all apps (monorepo)
pnpm --filter web dev             # buyer PWA only
pnpm --filter admin dev           # admin UI only
pnpm --filter api dev             # backend API only
pnpm build                        # build all
pnpm test                         # run all tests
pnpm test -- path/to/test.spec.ts # run single test
pnpm lint                         # lint all
pnpm typecheck                    # type-check all
```

---

## Architecture
```
apps/web        → Next.js PWA (Buyer, Agent, Vendor views)
apps/admin      → Admin Command Center (Ops, Finance, Support)
apps/api        → Backend API (all modules)
packages/ui     → Shared UI components
packages/core   → Domain types, enums, DTOs, validation schemas
packages/config → Env schema, feature flags, shared config
infra/          → IaC (Terraform/CloudFormation, manifests)
scripts/        → Migrations helpers, backfills, one-off scripts
docs/           → BRD, PRD, Architecture, DRD, QA, Ops Runbooks
```

API modules in `apps/api/src/modules/`: `auth`, `users`, `requests`, `quotes`, `orders`, `vendors`, `payments`, `logistics`, `notifications`, `reporting`, `agents`, `disputes`.

---

## Rules

### Business Logic — Do Not Guess
- **Never invent or change business rules** without explicit alignment with `amana-brd.md` / `amana-prd.md`.
- **Trust flows are sacrosanct:** escrow lifecycle, direct-to-vendor payout, dispute resolution, vendor vetting statuses — do not casually refactor these.
- **Role permissions** come from the PRD RBAC section, not general intuition. If ambiguous, ask.
- **Status enums** (Request, Order, Payment, Vendor, Shipment) must match the domain model in the architecture doc exactly.

### Code Quality
- No `any` in TypeScript. No unchecked `JSON.parse`. No bypassed validation.
- No new external dependencies without a clear reason and minimal surface area.
- No error handling for impossible scenarios; trust framework guarantees.
- No speculative abstractions — three similar lines beats a premature helper.
- No comments explaining WHAT; only WHY when truly non-obvious.

### Changes
- Touch only what the task requires. Do not "improve" adjacent code.
- Match existing module patterns before introducing new ones.
- Every changed line must trace to the user's request.

### Testing
- Non-trivial backend change = unit tests + integration tests.
- User-visible flows (requests, quotes, payments) = at least one E2E happy-path test.
- All tests, lint, typecheck must pass before merge.

---

## Commit Conventions
Conventional Commits. One logical concern per commit.
```
feat(api): add dispute creation endpoint
fix(web): handle offline request submission
chore(devops): update staging workflow
docs(ops): clarify vendor vetting checklist
```

---

## When to Ask vs Act
**Act directly:** behaviour clearly defined in BRD/PRD; internal refactors with no behaviour change; obvious bugs.

**Ask first:** ambiguous behaviour; anything touching payments, escrow, disputes, or vendor vetting; new integrations, new roles, or infra/CI changes.

---

## Out of Scope for Claude
- Legal/compliance wording, contracts, privacy policy text.
- Production cloud config outside IaC.
- Financial reporting logic used for statutory/tax purposes (without explicit instruction).
- Live payment gateway credentials/secrets or production webhook URLs.
- Monitoring/alerting rules that affect on-call without DevOps coordination.
- Files marked `MANUAL ONLY` or `SOURCE OF TRUTH` in `docs/`.
