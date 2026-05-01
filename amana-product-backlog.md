# 🗂️ Amana Nigeria – Ground Zero Product Backlog

**Version:** 1.0
**Date:** 2026-05-01
**Backlog Owner:** Product Lead (Ilu)
**Scrum Master:** TBD
**Sprint Length:** 2 weeks
**Audience:** Product, Engineering, Design, Ops, Finance, Founders

> This is the **single source of truth** for all work items — from today to launch and post-launch hardening.
> Every change to scope, priority, or status must be reflected here.

---

## 📊 Context Table

| Field | Value |
|-------|-------|
| 🏢 **Product** | Amana – Managed Procurement Marketplace |
| 🌍 **Market** | Nigeria (MVP: Lagos → Abuja → Port Harcourt) |
| 🎯 **MVP Target** | Lagos launch, limited categories, internal ops team |
| 📅 **Backlog Created** | 2026-05-01 |
| 📅 **Target Launch** | TBD — gated by Launch Readiness Checklist |
| 🏃 **Sprint Cadence** | 2-week sprints, Monday start |
| 👥 **Personas** | Buyer (Contractor / Church / SME), Vendor, Agent, Admin, Finance |
| 💰 **Revenue Model** | Commission/take-rate per order; future: embedded finance, bundles |
| 🔑 **Differentiator** | Managed flow, escrow, vetted vendors, documentation-first |
| 📐 **Architecture** | Next.js PWA + React Admin + NestJS API + PostgreSQL + Redis |
| 📎 **Key Docs** | BRD · PRD · Technical Architecture · DRD · QA Strategy · Ops Runbooks |
| 🤖 **AI Tooling** | Claude Code (coding), AI-assisted normalisation (future) |
| 📏 **Story Points** | Fibonacci: 1 · 2 · 3 · 5 · 8 · 13 · 21 |
| 🔢 **Velocity (est.)** | TBD — calibrate after Sprint 1 |

---

## 🧭 Status & Priority Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | **Done** – shipped and verified |
| 🔄 | **In Progress** – actively being worked |
| ⬜ | **Not Started** – in backlog, ready to pick up |
| 🚫 | **Blocked** – dependency or decision needed |
| 💤 | **Deferred / Ice Box** – intentionally pushed out |
| 🔴 | **Critical Priority** – launch blocker |
| 🟠 | **High Priority** – must do before launch |
| 🟡 | **Medium Priority** – nice to have pre-launch |
| 🟢 | **Low Priority** – post-launch |
| ⚫ | **Ice Box** – possible future work, no commitment |
| 📖 | Story |
| 🔧 | Task |
| 🐛 | Bug |
| 🔬 | Spike |
| 📋 | Chore |
| 🎯 | Milestone |

---

## 📈 Overall Launch Progress

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 OVERALL MVP PROGRESS
 [██░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░]  5%
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 Phase 0  — Planning & Docs      [████████████████████]  100% ✅
 Phase 1  — Foundation & Infra   [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 2  — Auth & RBAC          [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 3  — Buyer PWA            [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 4  — Admin Command Center [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 5  — Vendor Module        [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 6  — Quotes & Orders      [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 7  — Escrow & Payments    [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 8  — Logistics            [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 9  — Notifications        [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 10 — Agent Mode           [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 11 — Reporting            [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 12 — QA & Testing         [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 13 — Ops Enablement       [░░░░░░░░░░░░░░░░░░░░]    0% ⬜
 Phase 14 — Launch & Hardening   [░░░░░░░░░░░░░░░░░░░░]    0% ⬜

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 Total Items:  ~180+   Done: 10   In Progress: 0
 Critical Open Items: ~42        Blocked: 0
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## 🎯 PHASE 0 — Planning & Documentation
**Progress:** `[████████████████████] 100%` ✅
**Goal:** Establish the complete documentation foundation so every team member can build from truth, not assumptions.

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| P0-01 | 📋 | Business Requirements Document (BRD) | 🔴 | ✅ Done | 5 | Covers business objectives, market, KPIs, risks. File: `amana-brd.md` |
| P0-02 | 📋 | Product Requirements Document (PRD) | 🔴 | ✅ Done | 8 | Covers personas, functional/non-functional requirements. File: `amana-prd.md` |
| P0-03 | 📋 | Technical Architecture Document | 🔴 | ✅ Done | 8 | Stack, domain model, API design, security, DevOps. File: `amana-technical-architecture.md` |
| P0-04 | 📋 | Design & UX Requirements (DRD) | 🔴 | ✅ Done | 5 | Key journeys, visual language, trust cues. File: `amana-drd.md` |
| P0-05 | 📋 | QA & Testing Strategy | 🔴 | ✅ Done | 3 | Test pyramid, environments, release gates. File: `amana-qa-strategy.md` |
| P0-06 | 📋 | Operations Runbooks | 🔴 | ✅ Done | 5 | SOPs for intake, sourcing, fulfilment, disputes, agents. File: `amana-operations-runbooks.md` |
| P0-07 | 📋 | CLAUDE.md | 🟠 | ✅ Done | 2 | Persistent AI context, rules, conventions. File: `CLAUDE.md` |
| P0-08 | 📋 | Developer Setup Guide | 🟠 | ✅ Done | 3 | Local dev, env vars, commands, troubleshooting. File: `amana-developer-setup.md` |
| P0-09 | 📋 | Launch Readiness Checklist | 🟠 | ✅ Done | 3 | Pre-launch gate — Engineering, Ops, Legal, Finance, Customer. File: `amana-launch-readiness.md` |
| P0-10 | 📋 | Ground Zero Product Backlog | 🟠 | ✅ Done | 5 | This document. File: `amana-product-backlog.md` |

---

## 🏗️ PHASE 1 — Foundation & Infrastructure
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Stand up the monorepo, CI/CD, and all backing services so the team can build in confidence.
**Sprint Target:** Sprint 1

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| F1-01 | 🔧 | Initialise pnpm monorepo with `apps/web`, `apps/admin`, `apps/api`, `packages/*` | 🔴 | ⬜ | 3 | `pnpm install` works; all workspaces resolve. |
| F1-02 | 🔧 | TypeScript base config shared across all packages | 🔴 | ⬜ | 2 | `pnpm typecheck` passes everywhere. |
| F1-03 | 📋 | ESLint + Prettier configured for all packages | 🔴 | ⬜ | 2 | `pnpm lint` runs cleanly; pre-commit hook fails on violations. |
| F1-04 | 📋 | `.gitignore`, `.nvmrc`, `README.md` at repo root | 🟠 | ⬜ | 1 | |
| F1-05 | 🔧 | `docker-compose.yml` for local services (PostgreSQL 15, Redis 7, MinIO) | 🔴 | ⬜ | 3 | `docker compose up -d` starts all services; default ports documented. |
| F1-06 | 🔧 | NestJS app scaffolding in `apps/api` (modules, interceptors, pipes, filters) | 🔴 | ⬜ | 5 | Health endpoint `GET /api/v1/health` returns 200. |
| F1-07 | 🔧 | Next.js app scaffolding in `apps/web` with PWA config (next-pwa or workbox) | 🔴 | ⬜ | 5 | App installs as PWA; offline cache returns shell on disconnect. |
| F1-08 | 🔧 | React + Vite (or Next.js) scaffolding for `apps/admin` | 🔴 | ⬜ | 3 | Admin app runs on port 3002. |
| F1-09 | 🔧 | Shared `packages/core` — domain enums, status types, base DTOs | 🔴 | ⬜ | 3 | All status enums match PRD/Architecture doc exactly. |
| F1-10 | 🔧 | Shared `packages/ui` — base component library scaffold (Button, Input, Card, Badge) | 🟠 | ⬜ | 5 | Components exported from package; used in both web and admin. |
| F1-11 | 🔧 | Shared `packages/config` — env schema with Zod validation, feature flags | 🟠 | ⬜ | 3 | API fails to start if required env vars are missing. |
| F1-12 | 🔧 | Database ORM setup (TypeORM or Prisma) with connection to PostgreSQL | 🔴 | ⬜ | 3 | Migrations run successfully; ORM is accessible in all modules. |
| F1-13 | 🔧 | Redis client setup and connection pooling | 🔴 | ⬜ | 2 | Cache set/get works; session store works. |
| F1-14 | 🔧 | S3-compatible file storage client (MinIO local, S3 prod) with signed URL generation | 🔴 | ⬜ | 3 | File upload + signed download URL works end-to-end. |
| F1-15 | 🔧 | GitHub Actions CI pipeline (lint → typecheck → test → build) | 🔴 | ⬜ | 5 | All steps green on every PR; failing step blocks merge. |
| F1-16 | 🔧 | Staging environment provisioned (compute, DB, Redis, S3, DNS, SSL) | 🔴 | ⬜ | 8 | All apps reachable at staging URLs; HTTPS enforced. |
| F1-17 | 🔧 | Automated staging deploy on merge to `main` | 🟠 | ⬜ | 3 | |
| F1-18 | 🔧 | Error tracking integration (Sentry) in API and PWA | 🟠 | ⬜ | 2 | Test error appears in Sentry dashboard. |
| F1-19 | 🔧 | Structured logging (pino or winston) with log levels | 🟠 | ⬜ | 2 | Logs are JSON-formatted; log level controlled by env var. |
| F1-20 | 🔬 | Spike: evaluate containerisation approach (ECS vs Railway vs Render vs K8s) for MVP | 🟠 | ⬜ | 3 | Decision documented in `docs/` or PR description. |

---

## 🔐 PHASE 2 — Authentication & Authorisation
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Secure, role-aware access for all user types.
**Sprint Target:** Sprint 1–2

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| A2-01 | 📖 | **Story:** As a new user, I can sign up with phone + email so I have a verified Amana account | 🔴 | ⬜ | 5 | AC: Valid phone + email creates User; duplicate email/phone rejected; email verification sent. |
| A2-02 | 📖 | **Story:** As a registered user, I can log in and receive a JWT access + refresh token | 🔴 | ⬜ | 3 | AC: Login returns `accessToken` (15min TTL) + `refreshToken` (7d); invalid credentials → 401. |
| A2-03 | 🔧 | JWT refresh token rotation (silent refresh in PWA) | 🔴 | ⬜ | 3 | AC: Expired access token → client silently refreshes; revoked refresh → 401. |
| A2-04 | 🔧 | Role-based access control (RBAC) middleware — Buyer, Vendor, Agent, Admin, Finance | 🔴 | ⬜ | 5 | AC: Each role can only reach their permitted endpoints; role-bypass attempts return 403. |
| A2-05 | 📖 | **Story:** As an Admin or Finance user, I must set up MFA before accessing the Command Center | 🔴 | ⬜ | 5 | AC: TOTP or SMS-based MFA enforced; login fails without valid MFA code. |
| A2-06 | 📖 | **Story:** As a user, I can reset my password via email link so I can regain access | 🟠 | ⬜ | 3 | AC: Reset link expires in 30 min; used link is invalidated. |
| A2-07 | 📖 | **Story:** As a user, I can log out and have my refresh token invalidated | 🟠 | ⬜ | 2 | AC: Logout blacklists refresh token in Redis. |
| A2-08 | 🔧 | Rate limiting on auth endpoints (login, signup, OTP) | 🔴 | ⬜ | 2 | AC: > 5 failed login attempts in 10 min → 429 with backoff. |
| A2-09 | 🔧 | Secure token storage in PWA (HTTP-only cookies or secure local storage strategy) | 🔴 | ⬜ | 3 | AC: Tokens not accessible via JS in browser console. |
| A2-10 | 🔧 | Integration tests for all auth flows (signup, login, refresh, logout, MFA, rate limit) | 🔴 | ⬜ | 5 | AC: All happy and sad paths covered; tests pass in CI. |

---

## 📱 PHASE 3 — Buyer PWA
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Full buyer-facing PWA — from home screen to order tracking.
**Sprint Target:** Sprint 2–5

### 3.1 Foundation & Navigation

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-01 | 🔧 | PWA shell — navigation structure (Home, Requests, Bundles, Orders, Support, Profile) | 🔴 | ⬜ | 5 | AC: All nav sections reachable; active state shown; back navigation works. |
| B3-02 | 📖 | **Story:** As a buyer, I see a home screen with clear trust cues (escrow badge, vetted vendors) and a "Create Request" CTA | 🔴 | ⬜ | 3 | AC: Escrow, Vetted Vendor, and Support cues visible without scrolling on mobile. |
| B3-03 | 🔧 | Offline banner + sync queue — user sees clear message when offline; form data persists | 🔴 | ⬜ | 5 | AC: Submit while offline → saved locally → synced on reconnect; no data loss. |

### 3.2 Request Intake

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-04 | 📖 | **Story:** As a buyer, I can select a category (Construction / AV & Sound / Solar & Power / Retail Fit-Out / Other) to start a request | 🔴 | ⬜ | 3 | AC: Category tiles shown on step 1; selecting one advances the stepper. |
| B3-05 | 📖 | **Story:** As a buyer, I fill in project basics (name, category, short description) on step 1 of the form | 🔴 | ⬜ | 3 | AC: Inline validation; progress bar shows step 1 of 4. |
| B3-06 | 📖 | **Story:** As a buyer, I pin my delivery location (address, LGA, optional map pin) on step 2 | 🔴 | ⬜ | 5 | AC: LGA dropdown populated from Nigerian LGA list; map pin optional but saves coordinates. |
| B3-07 | 📖 | **Story:** As a buyer, I set my budget range and urgency (Flexible / Soon / Urgent) on step 3 | 🔴 | ⬜ | 3 | AC: Budget must be a valid range; urgency chip is required. |
| B3-08 | 📖 | **Story:** As a buyer, I upload supporting documents (PDF, image, spreadsheet, WhatsApp export) on step 4 | 🔴 | ⬜ | 5 | AC: Supports PDF/JPG/PNG/XLSX up to 10MB; multiple files; upload progress shown. |
| B3-09 | 📖 | **Story:** As a buyer, I review my request summary before submitting | 🔴 | ⬜ | 3 | AC: Summary shows all fields; "Edit" links go back to correct step. |
| B3-10 | 📖 | **Story:** As a buyer, after submitting, I see a confirmation screen with my Request ID and expected response time | 🔴 | ⬜ | 2 | AC: "We'll share curated quotes within 24 business hours" shown. |
| B3-11 | 🔧 | Draft auto-save — request form saves progress locally and to API on each step | 🟠 | ⬜ | 3 | AC: Closing and reopening the form restores the draft. |

### 3.3 Request Status & Tracking

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-12 | 📖 | **Story:** As a buyer, I can see all my requests and their statuses in a list | 🔴 | ⬜ | 3 | AC: Status badge shown per request (Draft/Submitted/Under Review/Quoted/Approved/Fulfilment/Delivered/Closed/Disputed). |
| B3-13 | 📖 | **Story:** As a buyer, I can open a request to see its full details and history | 🔴 | ⬜ | 3 | AC: Timeline of status changes shown with timestamps. |

### 3.4 Bundle Catalogue

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-14 | 📖 | **Story:** As a buyer, I can browse bundle categories (Church AV, Solar Packs, Retail Fit-Outs) | 🟠 | ⬜ | 5 | AC: Category cards shown; tapping opens tier options (Basic/Standard/Pro). |
| B3-15 | 📖 | **Story:** As a buyer, I can see a bundle detail page with component list, price range, add-ons, and FAQ | 🟠 | ⬜ | 5 | AC: Component list collapsible; add-ons checkboxes; "Request This Bundle" CTA pre-fills form. |
| B3-16 | 🔧 | Bundle templates administered by Admins and surfaced to Buyers | 🟠 | ⬜ | 5 | AC: Admin creates bundle → visible in PWA immediately. |

### 3.5 Quote Review & Approval

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-17 | 📖 | **Story:** As a buyer, I receive a notification and can view a curated quote with line items, vendor info, and delivery window | 🔴 | ⬜ | 5 | AC: Quote shows all line items, total, validity date, vendor tier badge, delivery window. |
| B3-18 | 📖 | **Story:** As a buyer, I can approve a quote and be taken to payment | 🔴 | ⬜ | 3 | AC: Approving quote → status moves to Approved → payment screen shown. |
| B3-19 | 📖 | **Story:** As a buyer, I can reject a quote with a reason | 🟠 | ⬜ | 2 | AC: Rejection reason saved; status returns to sourcing; Admin notified. |
| B3-20 | 📖 | **Story:** As a buyer, I can request changes to a quote | 🟡 | ⬜ | 3 | AC: Change request captured as note; Admin notified. |

### 3.6 Payment

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-21 | 📖 | **Story:** As a buyer, I see a clear payment summary (items, fee, escrow note) before paying | 🔴 | ⬜ | 3 | AC: "Your payment is held in secure escrow and only released after delivery is verified" shown. |
| B3-22 | 📖 | **Story:** As a buyer, I can pay via card or bank transfer through the integrated gateway | 🔴 | ⬜ | 8 | AC: Payment gateway modal opens; success updates order status to Paid; failure shows clear error. |
| B3-23 | 📖 | **Story:** As a buyer, I see my escrow status after paying | 🔴 | ⬜ | 2 | AC: Escrow status badge shows "In Escrow." |

### 3.7 Order & Delivery Tracking

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-24 | 📖 | **Story:** As a buyer, I can track my order status (Pending Pickup / In Transit / Delivered) | 🔴 | ⬜ | 3 | AC: Status updates in real time (via polling or push). |
| B3-25 | 📖 | **Story:** As a buyer, I receive SMS when my order is dispatched and delivered | 🔴 | ⬜ | 3 | AC: SMS sent within 2 min of status change. |

### 3.8 Messaging & Support

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-26 | 📖 | **Story:** As a buyer, I can message the Amana Ops team about my specific order | 🟠 | ⬜ | 8 | AC: Buyer ↔ Admin message thread per order; Admin sees in Command Center. |
| B3-27 | 📖 | **Story:** As a buyer, I can access FAQs and support contact in-app | 🟠 | ⬜ | 2 | AC: FAQ page with 10+ answers; WhatsApp/phone support link. |

### 3.9 Profile & Settings

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| B3-28 | 📖 | **Story:** As a buyer, I can view and edit my profile (name, phone, email, default address) | 🟠 | ⬜ | 3 | AC: Changes saved and reflected immediately. |
| B3-29 | 📖 | **Story:** As a buyer, I can view my order history with filter by date and status | 🟡 | ⬜ | 3 | AC: List shows past orders; tapping opens full order detail. |

---

## 🖥️ PHASE 4 — Admin Command Center
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Full internal ops tooling so the Amana team can run the procurement lifecycle.
**Sprint Target:** Sprint 2–6

### 4.1 Dashboard & Navigation

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AD4-01 | 🔧 | Admin app RBAC routing — Finance sees finance views; Ops sees request/vendor views | 🔴 | ⬜ | 5 | AC: Finance cannot access vendor management; Ops cannot trigger financial settlements. |
| AD4-02 | 📖 | **Story:** As an Admin, I see a dashboard with live metrics (open requests, pending quotes, active disputes, recent payments) | 🟠 | ⬜ | 5 | AC: All counts update in near real-time; quick links to each section. |

### 4.2 Request Management

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AD4-03 | 📖 | **Story:** As an Admin, I can see all requests in a filterable table (by status, category, LGA, date, persona) | 🔴 | ⬜ | 5 | AC: Filters persist on page reload; bulk-select for status changes. |
| AD4-04 | 📖 | **Story:** As an Admin, I can open a request in a 3-pane workspace (buyer info | normalisation fields | attachments) | 🔴 | ⬜ | 8 | AC: PDF viewer in right pane; editable fields in middle; buyer summary left. Keyboard shortcuts for common actions. |
| AD4-05 | 📖 | **Story:** As an Admin, I apply a category-specific normalisation checklist to confirm the request is complete | 🔴 | ⬜ | 5 | AC: Checklist per category (Construction/AV/Solar) with required and optional items; cannot mark Normalised until required items checked. |
| AD4-06 | 📖 | **Story:** As an Admin, I can move a request through status stages (Submitted → Under Review → Sourcing → Quoted) | 🔴 | ⬜ | 3 | AC: Status change logged with timestamp and actor. |
| AD4-07 | 🔧 | Internal notes on a request (not visible to buyer) | 🟠 | ⬜ | 3 | AC: Notes saved with author + timestamp. |

### 4.3 Sourcing Workflow

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AD4-08 | 📖 | **Story:** As an Admin, I can search vetted vendors by category and region to select for RFQ | 🔴 | ⬜ | 5 | AC: Search results show tier badge, past performance, and categories served. |
| AD4-09 | 📖 | **Story:** As an Admin, I can send a standardised RFQ to selected vendors with a deadline | 🔴 | ⬜ | 5 | AC: RFQ sent via email/in-app; deadline tracked; overdue RFQs highlighted. |
| AD4-10 | 📖 | **Story:** As an Admin, I can receive and record vendor quotes against an RFQ | 🔴 | ⬜ | 5 | AC: Quote entered with line items, delivery window, payment terms. |
| AD4-11 | 📖 | **Story:** As an Admin, I can compare multiple vendor quotes side by side | 🟠 | ⬜ | 5 | AC: Price, delivery time, payment terms, vendor tier shown per column. |

### 4.4 Quote Curation & Publishing

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AD4-12 | 📖 | **Story:** As an Admin, I can annotate and curate a quote (mark as recommended, add notes) before sending to buyer | 🔴 | ⬜ | 5 | AC: Buyer-facing view shows clean version; admin notes not shown to buyer. |
| AD4-13 | 📖 | **Story:** As an Admin, I can combine items from multiple vendors into one buyer-facing quote | 🟠 | ⬜ | 8 | AC: Multi-vendor quote clearly shows which vendor supplies each item. |
| AD4-14 | 📖 | **Story:** As an Admin, I can publish a quote to the buyer | 🔴 | ⬜ | 3 | AC: Buyer receives in-app notification + email; quote status = Sent. |

### 4.5 Order Management

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AD4-15 | 📖 | **Story:** As an Admin, I can convert an approved quote to an order and issue a PO to vendor(s) | 🔴 | ⬜ | 5 | AC: PO sent to vendor(s); order status = Confirmed; escrow wallet linked. |
| AD4-16 | 📖 | **Story:** As an Admin, I can update fulfilment status (Pending Pickup → In Transit → Delivered) | 🔴 | ⬜ | 3 | AC: Buyer notified on status change; timestamp logged. |
| AD4-17 | 📖 | **Story:** As an Admin, I can trigger a settlement milestone to release escrow to vendor | 🔴 | ⬜ | 5 | AC: Requires Finance role approval; settlement logged with amount and timestamp. |

### 4.6 Dispute Management

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AD4-18 | 📖 | **Story:** As an Admin, I can open a dispute on an order with a type, severity, and responsible party | 🔴 | ⬜ | 5 | AC: Dispute types: non-delivery, quality, wrong items. Severity: minor/major/critical. |
| AD4-19 | 📖 | **Story:** As an Admin, I can log evidence (photos, notes, call logs) on a dispute | 🔴 | ⬜ | 3 | AC: Evidence uploads attached to dispute record; viewable in timeline. |
| AD4-20 | 📖 | **Story:** As an Admin, I can record a resolution (replacement, partial refund, full refund, suspension) | 🔴 | ⬜ | 5 | AC: Resolution updates order and payment records; buyer notified. |

### 4.7 Finance Admin Tools

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AD4-21 | 📖 | **Story:** As a Finance user, I can view the full transaction log for all orders | 🔴 | ⬜ | 5 | AC: Filterable by date, order, status; shows escrow amounts, fees, gateway reference. |
| AD4-22 | 📖 | **Story:** As a Finance user, I can initiate a refund (full or partial) with a reason and audit log | 🔴 | ⬜ | 8 | AC: Refund requires Finance approval; recorded in PaymentRecord; buyer notified. |
| AD4-23 | 📖 | **Story:** As a Finance user, I can configure fee and commission rates per category or per client | 🟠 | ⬜ | 5 | AC: Fee config versioned; historical orders not affected by config changes. |
| AD4-24 | 📖 | **Story:** As a Finance user, I can export transaction data to CSV | 🟠 | ⬜ | 3 | AC: Export includes order ID, buyer, vendor, amounts, dates, status. |

---

## 🏭 PHASE 5 — Vendor Module
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Vendor registry with vetting, performance tracking, and tiering.
**Sprint Target:** Sprint 3–5

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| V5-01 | 🔧 | Vendor entity, migrations, and base CRUD APIs | 🔴 | ⬜ | 5 | AC: Vendor can be created/updated/retrieved via Admin API. |
| V5-02 | 📖 | **Story:** As an Admin, I can create a vendor profile (legal name, CAC, TIN, contacts, categories, regions, bank details) | 🔴 | ⬜ | 5 | AC: All required fields validated; duplicate CAC rejected. |
| V5-03 | 📖 | **Story:** As an Admin, I can upload vendor documents (licenses, certifications, insurance) | 🔴 | ⬜ | 3 | AC: Documents stored in S3; viewable in vendor profile; file type and size validated. |
| V5-04 | 📖 | **Story:** As a Vendor Manager, I can move a vendor through the vetting workflow (Applied → Under Review → Approved / Suspended / Deactivated) | 🔴 | ⬜ | 5 | AC: Status changes logged; suspended vendors excluded from RFQ sourcing. |
| V5-05 | 🔧 | Vetting checklist per vendor application (required docs, background checks) | 🔴 | ⬜ | 3 | AC: Cannot mark vendor Approved until all required checklist items are done. |
| V5-06 | 🔧 | Vendor performance metrics calculation (on-time %, defect rate, dispute rate, volume) | 🟠 | ⬜ | 8 | AC: Metrics recomputed after each order closes; viewable in vendor profile. |
| V5-07 | 🔧 | Vendor tiering engine (Bronze/Silver/Gold) based on performance thresholds | 🟠 | ⬜ | 5 | AC: Tier updates automatically when thresholds crossed; manual override by Admin. |
| V5-08 | 📖 | **Story:** As a Vendor, I can log in and view my active orders (Phase 2 scope) | 🟡 | 💤 | 8 | AC: Vendor portal shows orders, items, delivery location, Amana contact. Deferred to post-MVP. |
| V5-09 | 📖 | **Story:** As a Vendor, I can update order fulfilment status (Phase 2 scope) | 🟡 | 💤 | 5 | AC: Status update triggers buyer notification. Deferred to post-MVP. |

---

## 📄 PHASE 6 — Quotes & Orders
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Complete data model and APIs for the quote-to-order lifecycle.
**Sprint Target:** Sprint 3–4

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| Q6-01 | 🔧 | Quote entity + QuoteLineItem entity + migrations | 🔴 | ⬜ | 5 | AC: Matches architecture doc domain model exactly. |
| Q6-02 | 🔧 | Quote CRUD APIs (Admin: create, edit; Buyer: view, approve, reject) | 🔴 | ⬜ | 8 | AC: Buyer cannot create/edit quotes; Admin cannot approve as buyer. |
| Q6-03 | 🔧 | Order entity + OrderEvent audit trail + migrations | 🔴 | ⬜ | 5 | AC: Every status change recorded in OrderEvent with actor and timestamp. |
| Q6-04 | 🔧 | Order creation from approved quote (atomic: quote → order → escrow wallet) | 🔴 | ⬜ | 8 | AC: If any step fails, transaction rolls back; no orphan orders. |
| Q6-05 | 🔧 | Order status management APIs | 🔴 | ⬜ | 3 | AC: Only Admin can progress order status; status transitions validated against allowed FSM. |
| Q6-06 | 🔧 | Quote validity enforcement (expired quotes cannot be approved) | 🟠 | ⬜ | 2 | AC: Expired quote returns 409; buyer sees "Quote Expired" message. |
| Q6-07 | 🔬 | Spike: multi-vendor order fulfilment design (one order, multiple shipments) | 🟠 | ⬜ | 3 | AC: Decision on data model and settlement flow documented before implementation. |

---

## 💰 PHASE 7 — Escrow & Payments
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Secure, auditable payment collection and vendor settlement.
**Sprint Target:** Sprint 4–5 (most critical phase)

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| P7-01 | 🔧 | Payment / EscrowTransaction entity + migrations | 🔴 | ⬜ | 5 | AC: Matches architecture doc; statuses: Pending, Paid, Partially Paid, Refunded, Settled. |
| P7-02 | 🔧 | Payment gateway integration (Paystack or Flutterwave) — sandbox first | 🔴 | ⬜ | 8 | AC: Initialize payment API returns payment link; test card completes payment in sandbox. |
| P7-03 | 🔧 | Payment webhook handler — idempotent, signature-verified | 🔴 | ⬜ | 8 | AC: Duplicate webhook events do not double-credit; invalid signatures return 401. |
| P7-04 | 🔧 | Escrow status management (Pending → Paid → Released/Refunded) | 🔴 | ⬜ | 5 | AC: Funds shown as "in escrow" until Admin triggers settlement. |
| P7-05 | 📖 | **Story:** As a Finance user, I can trigger a vendor payout (settlement) against a verified delivery | 🔴 | ⬜ | 8 | AC: Payout requires: delivery verified, no open disputes, Finance role. Payout recorded with gateway reference. |
| P7-06 | 📖 | **Story:** As a Finance user, I can trigger a full or partial refund to a buyer with reason and approval | 🔴 | ⬜ | 8 | AC: Refund goes through gateway; buyer notified; escrow record updated. |
| P7-07 | 🔧 | Fee and commission calculation applied at payment initialisation | 🟠 | ⬜ | 5 | AC: Correct fee deducted based on category config; itemised in payment summary. |
| P7-08 | 🔧 | Payment reconciliation report (daily escrow balance vs orders vs payouts) | 🟠 | ⬜ | 8 | AC: Discrepancies surfaced; Finance can export reconciliation data. |
| P7-09 | 🔬 | Spike: evaluate mobile money payment option (USSD, bank app) for MVP | 🟡 | ⬜ | 3 | AC: Decision on whether to include in MVP or defer. |
| P7-10 | 🔧 | Payment gateway production setup and Go-Live checklist (credentials, webhook URL, IP whitelist) | 🔴 | ⬜ | 3 | AC: Completed in `amana-launch-readiness.md` Section 3. |

---

## 🚚 PHASE 8 — Logistics & Fulfilment
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Track and verify delivery from vendor to buyer.
**Sprint Target:** Sprint 5–6

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| L8-01 | 🔧 | Shipment entity + migrations (pickup, delivery, carrier, ETA, status) | 🔴 | ⬜ | 3 | AC: One order can have multiple shipments (multi-vendor or part deliveries). |
| L8-02 | 📖 | **Story:** As an Admin, I can create and update a shipment record (carrier, ETA, status) | 🔴 | ⬜ | 5 | AC: Status transitions: Pending Pickup → In Transit → Delivered / Failed / Rescheduled. |
| L8-03 | 📖 | **Story:** As an Admin, I can upload delivery verification photos, signed delivery notes, and site videos | 🔴 | ⬜ | 5 | AC: Documents linked to shipment; viewable in order detail; required before settlement. |
| L8-04 | 📖 | **Story:** As an Admin, I can mark a delivery as verified, triggering readiness for vendor settlement | 🔴 | ⬜ | 3 | AC: Verification creates an audit log entry; Finance notified. |
| L8-05 | 🔧 | Buyer-facing shipment status display (In Transit / Delivered) in PWA | 🔴 | ⬜ | 3 | AC: Status shown in order detail; ETA visible when available. |
| L8-06 | 🔧 | Logistics API hooks — extension points for future 3PL integration (no concrete integration yet) | 🟡 | ⬜ | 3 | AC: Interface defined; implementation is no-op stub for MVP. |

---

## 📬 PHASE 9 — Notifications & Communications
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Buyers and Admins are kept in sync at every critical event.
**Sprint Target:** Sprint 4–6

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| N9-01 | 🔧 | Notification entity + event registry (all notification triggers defined) | 🔴 | ⬜ | 3 | AC: Events defined: Quote Available, Payment Received, Order Dispatched, Delivery Completed, Dispute Opened/Updated/Resolved. |
| N9-02 | 🔧 | Email notification service (SendGrid or equivalent) | 🔴 | ⬜ | 5 | AC: Email sent within 30 seconds of trigger; retry on failure; bounce handling. |
| N9-03 | 🔧 | SMS notification service (Twilio or equivalent) for critical events | 🔴 | ⬜ | 5 | AC: SMS for: Payment Received, Order Dispatched, Delivery Completed, Dispute Opened. Delivered within 2 min. |
| N9-04 | 🔧 | In-app notifications — bell icon with unread count | 🟠 | ⬜ | 5 | AC: Unread count updates on login; clicking notification navigates to relevant context. |
| N9-05 | 📖 | **Story:** As a buyer, I can message the Amana Admin team per order; Admin replies in Command Center | 🟠 | ⬜ | 8 | AC: Thread scoped to order ID; both parties see all messages; no direct buyer-vendor contact. |
| N9-06 | 📖 | **Story:** As an Agent, I can generate an SMS receipt for a cash payment collected on behalf of a buyer | 🟠 | ⬜ | 5 | AC: Receipt sent to buyer's phone within 1 min; includes amount, project ID, timestamp. |
| N9-07 | 🔧 | Notification preference management (opt-out of non-critical emails) | 🟡 | ⬜ | 3 | AC: User can turn off email notifications; SMS for payments cannot be disabled. |

---

## 👤 PHASE 10 — Agent Mode
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Enable offline-assisted procurement via trusted local agents.
**Sprint Target:** Sprint 6–7

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| AG10-01 | 🔧 | Agent role provisioning and per-agent transaction limits | 🟠 | ⬜ | 3 | AC: Admin sets per-agent daily cash limit; exceeded limit blocks new collections. |
| AG10-02 | 📖 | **Story:** As an Agent, I see a simplified home screen (New Request / Collect Payment / View Projects) | 🟠 | ⬜ | 5 | AC: Large tap targets; minimal text; high contrast for outdoor use. |
| AG10-03 | 📖 | **Story:** As an Agent, I can register a new buyer and submit a request on their behalf | 🟠 | ⬜ | 5 | AC: Simplified form with dropdowns; request tagged with agent ID. |
| AG10-04 | 📖 | **Story:** As an Agent, I can record a cash payment for a project and trigger an SMS receipt to the buyer | 🟠 | ⬜ | 5 | AC: Payment recorded; SMS receipt sent to buyer phone; agent reconciliation record updated. |
| AG10-05 | 📖 | **Story:** As an Agent, I can see my open projects (funding status, fulfilment stage) | 🟡 | ⬜ | 3 | AC: List shows all projects where agent is registered; status badges shown. |
| AG10-06 | 📖 | **Story:** As an Admin, I can see an agent's KPIs (volume, errors, reconciliation compliance) | 🟡 | ⬜ | 5 | AC: Agent dashboard in Command Center with daily/weekly metrics. |
| AG10-07 | 🔬 | Spike: evaluate offline-first PWA for agent (IndexedDB sync, conflict resolution) | 🟠 | ⬜ | 3 | AC: Decision on offline depth for agent mode documented before sprint. |

---

## 📊 PHASE 11 — Reporting & Analytics
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Give leadership and ops the visibility to make decisions.
**Sprint Target:** Sprint 6–7

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| R11-01 | 📖 | **Story:** As an Admin, I see a GMV dashboard (by period and category) | 🟠 | ⬜ | 5 | AC: GMV shown for today, this week, this month, all time; filterable by category. |
| R11-02 | 📖 | **Story:** As an Admin, I see order counts by status | 🟠 | ⬜ | 3 | AC: Counts shown as numbers and donut chart; drillable to list view. |
| R11-03 | 📖 | **Story:** As an Admin, I see top buyers and top vendors by order count and GMV | 🟡 | ⬜ | 3 | AC: Top 10 of each shown. |
| R11-04 | 📖 | **Story:** As an Admin, I see dispute counts and breakdown by reason and resolution | 🟠 | ⬜ | 3 | AC: Dispute rate vs total orders shown; breakdown by type (non-delivery, quality, etc.). |
| R11-05 | 📖 | **Story:** As a Finance user, I can export any report to CSV | 🟠 | ⬜ | 3 | AC: All reports have a "Download CSV" button; includes correct date filters. |
| R11-06 | 🔧 | SLA tracking — request-to-first-quote time per category | 🟡 | ⬜ | 5 | AC: Average and P95 request-to-quote time shown in ops dashboard; alerts when SLA breached. |
| R11-07 | 📖 | **Story:** As an Admin, I see key operational KPIs weekly (NPS, repeat rate, on-time %) | 🟡 | ⬜ | 5 | AC: KPI cards with week-over-week trend arrows. |

---

## 🧪 PHASE 12 — QA & Testing
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** A test suite that prevents regressions and meets release gates defined in `amana-qa-strategy.md`.
**Sprint Target:** Ongoing — runs parallel to all phases

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| QA12-01 | 🔧 | Unit test framework configured (Jest/Vitest) for API and UI packages | 🔴 | ⬜ | 3 | AC: `pnpm test` runs; coverage report generated. |
| QA12-02 | 🔧 | Integration test setup with Dockerised test DB and Redis | 🔴 | ⬜ | 5 | AC: Integration tests hit real DB; clean state per test run. |
| QA12-03 | 🔧 | E2E framework setup (Playwright) for critical buyer and admin flows | 🔴 | ⬜ | 5 | AC: E2E suite runnable against staging with test accounts. |
| QA12-04 | 🔧 | CI gates enforce: unit pass, integration pass, E2E smoke pass, coverage ≥ 80% for critical modules | 🔴 | ⬜ | 3 | AC: PR cannot merge if any gate fails. |
| QA12-05 | 🔧 | SAST tool integrated into CI (e.g., CodeQL or Semgrep) | 🔴 | ⬜ | 3 | AC: Scan runs on every PR; High/Critical findings block merge. |
| QA12-06 | 🔧 | Dependency vulnerability scanning (npm audit or Snyk) in CI | 🔴 | ⬜ | 2 | AC: Critical CVEs block merge. |
| QA12-07 | 🔧 | Load test scripts for key endpoints (request create, quote approve, payment init) | 🟠 | ⬜ | 5 | AC: Simulate 500 concurrent users; p95 < 500ms for all key endpoints. |
| QA12-08 | 🔬 | Security review: auth bypass, IDOR, role escalation test cases | 🔴 | ⬜ | 5 | AC: All documented attack vectors tested and passing. |
| QA12-09 | 🔧 | Usability testing plan with 5 real users per persona (contractor, church admin, SME) | 🟠 | ⬜ | 3 | AC: Tests scheduled on staging; findings fed into backlog. |
| QA12-10 | 📋 | PWA offline and low-bandwidth test (device lab or BrowserStack + throttle) | 🟠 | ⬜ | 3 | AC: Full request flow works offline on Android; syncs on reconnect. |

---

## 🔧 PHASE 13 — Operations Enablement
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Ops team is tool-trained, equipped with templates, and ready to handle real requests.
**Sprint Target:** Sprint 6–7 (parallel track with Engineering)

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| OPS13-01 | 🔧 | Ops team training sessions on Admin Command Center | 🔴 | ⬜ | 5 | AC: All Sourcing Specialists and Vendor Managers can complete key flows without engineering support. |
| OPS13-02 | 📋 | RFQ email templates prepared for all initial categories (Construction, AV, Solar) | 🔴 | ⬜ | 3 | AC: Templates reviewed by Ops Lead; used in first live RFQs. |
| OPS13-03 | 📋 | Buyer communication templates (in-app, SMS, email) for each key event | 🟠 | ⬜ | 3 | AC: Templates loaded into notification service. |
| OPS13-04 | 📋 | Vendor onboarding packet (welcome letter, document checklist, SLA terms) | 🟠 | ⬜ | 3 | AC: Packet sent to all pre-launch vendors. |
| OPS13-05 | 📋 | Dispute management training for L1 Support team | 🔴 | ⬜ | 3 | AC: Team can classify and initiate disputes per runbook. |
| OPS13-06 | 📋 | Finance reconciliation process tested with at least 2 mock orders end-to-end | 🔴 | ⬜ | 5 | AC: Finance Lead confirms process is correct and repeatable. |
| OPS13-07 | 📋 | Agent training materials (app walkthrough, receipt process, reconciliation steps) | 🟡 | ⬜ | 3 | AC: Training completed before any agent goes live. |
| OPS13-08 | 🔬 | Vendor recruitment — identify and onboard ≥ 5 Gold/Silver vendors per launch category | 🔴 | ⬜ | 8 | AC: Vendors fully vetted, approved in system, bank details recorded, first test RFQ completed. |
| OPS13-09 | 📋 | Beta buyer recruitment (10–20 buyers across Contractor, Church, SME personas) | 🔴 | ⬜ | 5 | AC: Beta users confirmed, test transactions scheduled. |

---

## 🚀 PHASE 14 — Launch & Hardening
**Progress:** `[░░░░░░░░░░░░░░░░░░░░] 0%`
**Goal:** Production-ready platform, legally clear, operationally sound, monitored, and hardened for real traffic.
**Sprint Target:** Sprint 7–8 (final sprint before launch)

| ID | Type | Title | Priority | Status | Points | AC / Notes |
|----|------|-------|----------|--------|--------|-----------|
| LA14-01 | 🎯 | **MILESTONE: All Launch Readiness Checklist Critical items complete** | 🔴 | ⬜ | — | Gate: 0 Critical items open in `amana-launch-readiness.md`. |
| LA14-02 | 📖 | **Story:** As a new buyer, I am guided through an in-app onboarding walkthrough on first login | 🟠 | ⬜ | 5 | AC: Walkthrough shows: what Amana does, how escrow works, how to create a request; skippable after step 1. |
| LA14-03 | 📋 | Terms & Conditions and Privacy Policy pages live in PWA | 🔴 | ⬜ | 2 | AC: Linked from sign-up; must be accepted to proceed. |
| LA14-04 | 📋 | Go-live runbook written, dry-run completed by Engineering + Ops | 🔴 | ⬜ | 5 | AC: Runbook covers: prod deploy, smoke test, rollback trigger, comms. |
| LA14-05 | 📋 | Production observability verified (Sentry, logging, alerts active) | 🔴 | ⬜ | 3 | AC: Test error appears in Sentry; test alert fires. |
| LA14-06 | 📋 | Beta program end-to-end transactions (3+ real orders in staging with real vendors) | 🔴 | ⬜ | 8 | AC: At least one request per category (Construction, AV, Solar) completed in staging. |
| LA14-07 | 📋 | Beta NPS ≥ 40 before opening to general buyers | 🟠 | ⬜ | 3 | AC: Survey sent post-delivery; results reviewed by Product Lead. |
| LA14-08 | 📋 | Incident war-room channel and launch-week on-call rota set | 🔴 | ⬜ | 2 | AC: All on-call engineers confirmed; escalation path documented. |
| LA14-09 | 📋 | Post-launch KPI review scheduled at Day 7, Day 14, Day 30 | 🟠 | ⬜ | 1 | AC: Review meetings booked; KPI targets documented. |
| LA14-10 | 🎯 | **MILESTONE: Lagos MVP Launch** | 🔴 | ⬜ | — | Gated by LA14-01. Target TBD. |

---

## 🔭 POST-LAUNCH — Future Backlog (Ice Box)

> These items have been identified but are **not committed** for the MVP. They will be prioritised in subsequent planning sessions.

| ID | Type | Title | Target Phase | Notes |
|----|------|-------|-------------|-------|
| ICE-01 | 📖 | Self-service vendor onboarding (automated KYC, document checks) | Post-MVP | Reduces Vendor Manager workload at scale. |
| ICE-02 | 📖 | Vendor portal — order management, status updates by vendor | Post-MVP v1.1 | Required to scale beyond manual PO communication. |
| ICE-03 | 📖 | UnityFund / diaspora capital integration (project wallet, trustee API) | Phase 2 | See BRD Section 6.2. Contracts may govern timeline. |
| ICE-04 | 📖 | Advanced price benchmarking and vendor scoring (analytics layer) | Phase 2 | Requires 6+ months of order data. |
| ICE-05 | 📖 | Cross-border procurement (Ghana, Benin, Cameroon corridors) | Phase 3 | Regulatory review needed per country. |
| ICE-06 | 📖 | Native mobile apps (iOS/Android) | Phase 2 | If PWA install rates < 40% after 3 months. |
| ICE-07 | 📖 | Embedded finance / buy-now-pay-later with lending partners | Phase 2–3 | Regulatory and partner dependency. |
| ICE-08 | 🔧 | Real-time logistics tracking (3PL API integration) | Phase 2 | Requires identified 3PL partner. |
| ICE-09 | 🔧 | Data warehouse + ML pipeline (vendor scoring, price prediction) | Phase 3 | Needs 12+ months of data. |
| ICE-10 | 📖 | Public bundle marketplace (curated, limited) | Phase 2 | Must not undermine managed flow trust model. |
| ICE-11 | 📖 | Multi-city expansion tooling (region-based vendor pools, pricing, ops) | Phase 2 | Lagos proven first → Abuja → Port Harcourt. |
| ICE-12 | 📖 | Agent app as native Android app (for markets with limited PWA support) | Phase 2 | Evaluate post-launch agent PWA adoption. |

---

## 🐛 Known Risks & Pre-emptive Bugs Log

> Log known technical risks and pre-identified bugs here before they become production issues.

| ID | Type | Title | Severity | Status | Notes |
|----|------|-------|----------|--------|-------|
| RISK-01 | 🔬 | Payment webhook replay attacks — ensure idempotency key is enforced at DB level | 🔴 Critical | ⬜ | Must be addressed in P7-03. |
| RISK-02 | 🔬 | PWA service worker caching stale API responses — buyers may see outdated quote statuses | 🟠 High | ⬜ | Define cache strategy: cache-first for static, network-first for API. |
| RISK-03 | 🔬 | Offline form submit race condition — duplicate request submission if reconnect fires twice | 🟠 High | ⬜ | Idempotency key on request creation endpoint required. |
| RISK-04 | 🔬 | Nigerian network latency — file upload timeouts for large PDFs on slow connections | 🟠 High | ⬜ | Implement chunked/resumable upload; client-side compression for images. |
| RISK-05 | 🔬 | Vendor payout to wrong bank account if bank details change mid-order | 🔴 Critical | ⬜ | Lock bank details at order creation; require Finance sign-off to change. |
| RISK-06 | 🔬 | Admin role bypass — ensure Finance actions cannot be triggered by Ops role | 🔴 Critical | ⬜ | Fine-grained permission check on refund and settlement endpoints. |
| RISK-07 | 🔬 | Expired JWT used if client clock is skewed | 🟡 Medium | ⬜ | Server-side clock is authoritative; client clock skew tolerated within 60 seconds. |
| RISK-08 | 🔬 | S3 signed URL expiry — documents inaccessible if URL cached beyond TTL | 🟡 Medium | ⬜ | Frontend should request fresh signed URLs on each page load, not cache in localStorage. |
| RISK-09 | 🔬 | Database migration failure mid-deploy leaves DB in inconsistent state | 🔴 Critical | ⬜ | All migrations must be backwards-compatible; test rollback on staging before prod. |
| RISK-10 | 🔬 | Vendor document storage compliance — sensitive docs (CAC, TIN, bank) need access control | 🟠 High | ⬜ | S3 bucket policy must restrict access to Admin role only; no public URLs for vendor docs. |

---

## 📋 Backlog Refinement & Ceremonies

| Ceremony | Cadence | Participants | Duration |
|----------|---------|-------------|----------|
| Sprint Planning | Every 2 weeks (Monday) | Full team | 2 hours |
| Daily Standup | Daily | Engineering + Product | 15 min |
| Backlog Refinement | Weekly (Wednesday) | Product + Engineering | 1 hour |
| Sprint Review | Every 2 weeks (Friday) | Full team + Stakeholders | 1 hour |
| Retrospective | Every 2 weeks (Friday) | Full team | 45 min |
| Launch Readiness Review | Weekly from Sprint 6 | Founders + PL + Eng Lead + Ops Lead | 1 hour |

---

## 📌 Definition of Done (DoD)

A backlog item is **Done** when ALL of the following are true:

- [ ] Code reviewed and approved by at least one peer
- [ ] All unit and integration tests pass in CI
- [ ] No new lint errors or type errors introduced
- [ ] Relevant E2E test updated or added (for user-facing flows)
- [ ] Acceptance criteria verified against staging environment
- [ ] Feature demonstrated in Sprint Review (for stories)
- [ ] No open Critical or High bugs against the item
- [ ] Docs updated if behaviour change is externally visible (API, runbook, CLAUDE.md)

---

*Backlog Owner: Update status, points, and progress bars at the end of each sprint.
This document is the source of truth — keep it or sync it to your issue tracker (Linear/Jira) of choice.*
