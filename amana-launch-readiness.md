# Amana Nigeria – Launch Readiness Checklist

**Version:** 1.0
**Date:** May 2026
**Owner:** Product Lead + Ops Lead
**Audience:** Founders, Product, Engineering, Ops, Finance, Legal

> This document is the pre-launch gate for the Amana MVP. **Nothing goes live until every Critical item is ✅.** High items require sign-off from the relevant owner. Medium/Low items may be deferred post-launch with explicit approval.

---

## Status Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Complete — verified |
| 🔄 | In progress |
| ⬜ | Not started |
| 🚫 | Blocked — needs resolution |
| 💤 | Deferred — post-launch |
| 🔴 | Critical — must be done before launch |
| 🟠 | High — strong preference for pre-launch |
| 🟡 | Medium — nice to have |
| 🟢 | Low — post-launch is acceptable |

---

## Overall Launch Readiness

```
Launch Readiness: [██░░░░░░░░░░░░░░░░░░] 12%

Critical Items:  9 / 49 complete
High Items:      1 / 28 complete
Medium Items:    0 / 8 complete
```

> Update this header as items are completed.

---

## Section 1: Engineering & Platform

### 1.1 Infrastructure

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| E1 | 🔴 | Production environment provisioned (compute, DB, Redis, S3, DNS) | DevOps | ⬜ | |
| E2 | 🔴 | HTTPS enforced on all endpoints — no plain HTTP | DevOps | ⬜ | |
| E3 | 🔴 | PostgreSQL production DB with automated daily backups | DevOps | ⬜ | RPO ≤ 1hr |
| E4 | 🔴 | Secrets management (KMS or equivalent) — no secrets in code/env files | DevOps | ✅ | AWS Secrets Manager configured |
| E5 | 🔴 | Production and staging environments fully separated (credentials, DB, keys) | DevOps | ✅ | Terraform IaC isolation configured |
| E6 | 🟠 | Point-in-time recovery tested for PostgreSQL | DevOps | ⬜ | RTO ≤ 4hrs |
| E7 | 🟠 | Redis persistence configured (AOF or RDB) | DevOps | ⬜ | |
| E8 | 🟠 | CDN configured for PWA static assets | DevOps | ⬜ | |
| E9 | 🟡 | Infrastructure as Code (IaC) committed and reviewed | DevOps | ⬜ | |

### 1.2 CI/CD & Deployment

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| E10 | 🔴 | CI pipeline fully green (lint, typecheck, unit, integration, build) | Engineering | ✅ | |
| E11 | 🔴 | Production deploy requires manual approval gate | DevOps | ⬜ | |
| E12 | 🔴 | Rollback strategy tested — can revert a bad prod deploy in < 15 min | Engineering | ⬜ | |
| E13 | 🟠 | Blue/green or rolling deployment configured | DevOps | ⬜ | |
| E14 | 🟠 | Database migrations are backwards-compatible (zero-downtime deploy) | Engineering | ⬜ | |

### 1.3 Application Readiness

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| E15 | 🔴 | All Critical and High severity bugs resolved | Engineering | ⬜ | |
| E16 | 🔴 | E2E smoke suite passing on staging | QA | ⬜ | |
| E17 | 🔴 | Unit + integration test coverage ≥ 80% for critical services | QA | 🔄 | API: CI fails below 80% of lines in the 14 services for orders, money and accounts. The web app has no tests of its own yet (ENG-03) |
| E18 | 🔴 | Payment gateway in production mode (not test keys) | Engineering | ⬜ | |
| E19 | 🔴 | Payment webhook signature verification active | Engineering | 🔄 | Payment messages without a valid signature are refused. Paystack’s newer signature header is not supported yet, and nothing has been tried with a real account (AM-020) |
| E20 | 🔴 | Webhook endpoint idempotency tested | Engineering | ✅ | |
| E21 | 🔴 | Escrow flow tested end-to-end in staging | QA | ⬜ | |
| E22 | 🟠 | PWA installs and works offline (basic cache) on Android | QA | ⬜ | |
| E23 | 🟠 | App tested on low-end Android device (e.g., ≤ 2GB RAM) | QA | ⬜ | |
| E24 | 🟠 | PWA first meaningful paint ≤ 3 seconds on 3G | QA | ⬜ | |
| E25 | 🟠 | Load tested at 500 concurrent users (MVP baseline) | QA | ⬜ | |
| E26 | 🟡 | Full 5,000 concurrent user load test passed | QA | ⬜ | |

### 1.4 Security

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| E27 | 🔴 | SAST scan — no unmitigated High or Critical findings | Engineering | ✅ | |
| E28 | 🔴 | Dependency scan — no known critical CVEs in production deps | Engineering | ✅ | |
| E29 | 🔴 | Auth bypass tests passed (role escalation, IDOR) | QA | ⬜ | |
| E30 | 🔴 | MFA enforced for Admin and Finance roles | Engineering | ✅ | |
| E31 | 🔴 | Audit logs active for: logins, role changes, refunds, settlements, disputes | Engineering | ✅ | |
| E32 | 🟠 | Manual security review of payment and admin flows | Engineering | ⬜ | |
| E33 | 🟠 | Rate limiting active on auth endpoints | Engineering | ✅ | |
| E34 | 🟠 | Input validation and XSS tests on all public forms | QA | ⬜ | |

### 1.5 Observability

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| E35 | 🔴 | Centralised logging active in production | DevOps | ✅ | Custom structured AppLogger |
| E36 | 🔴 | Error tracking (Sentry or equivalent) active | DevOps | 🔄 | Built, without personal data. Needs a Sentry account, then a test error that shows up there (ENG-04) |
| E37 | 🔴 | Alerts configured for: elevated error rate, payment gateway failures, high latency | DevOps | ⬜ | |
| E38 | 🟠 | Metrics dashboard live (latency, error rate, DB health) | DevOps | ⬜ | |
| E39 | 🟠 | On-call rotation established with escalation path | Ops/Engineering | ⬜ | |

---

## Section 2: Operations Readiness

### 2.1 Team & Process

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| O1 | 🔴 | Ops team trained on Admin Command Center | Ops Lead | ⬜ | |
| O2 | 🔴 | Sourcing SLAs documented and acknowledged by team (e.g., ≤ 24hr to first quote) | Ops Lead | ⬜ | |
| O3 | 🔴 | Request intake and normalisation runbook in place | Ops Lead | ⬜ | See `amana-operations-runbooks.md` |
| O4 | 🔴 | Dispute management runbook in place and team trained | Ops Lead | ⬜ | |
| O5 | 🔴 | Settlement and reconciliation process established | Finance Ops | ⬜ | |
| O6 | 🟠 | Vendor onboarding packet (templates, checklist) prepared | Vendor Manager | ⬜ | |
| O7 | 🟠 | At least 5 vetted Gold/Silver vendors per launch category | Vendor Manager | ⬜ | |
| O8 | 🟠 | RFQ templates prepared for all initial categories | Ops Lead | ⬜ | |
| O9 | 🟠 | Buyer communication templates (in-app, SMS, email) drafted | Product | ⬜ | |
| O10 | 🟡 | Agent training materials prepared | Ops Lead | ⬜ | |

### 2.2 Categories & Bundles

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| O11 | 🔴 | At least one Bundle catalogue live (e.g., Church AV Basic/Standard/Pro) | Product | ⬜ | |
| O12 | 🔴 | Construction category sourcing tested with a real vendor | Ops | ⬜ | |
| O13 | 🟠 | Solar/power category sourcing tested | Ops | ⬜ | |
| O14 | 🟡 | FMCG / retail fit-out category ready | Ops | ⬜ | May launch post-MVP |

---

## Section 3: Finance & Payments

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| F1 | 🔴 | Payment gateway production account active and verified | Finance/Ops | ⬜ | Paystack or Flutterwave |
| F2 | 🔴 | Escrow/settlement flow approved by Finance and tested in staging | Finance | ⬜ | |
| F3 | 🔴 | Fee and commission structure configured per category | Finance | ⬜ | |
| F4 | 🔴 | Refund and partial refund flow tested | Engineering | 🔄 | Passes automatic tests with a stand-in for Paystack. Not tried with a real Paystack account (AM-022) |
| F5 | 🔴 | Reconciliation process documented and first run tested | Finance Ops | ⬜ | |
| F6 | 🟠 | Vendor payout process established with Finance | Finance | ⬜ | |
| F7 | 🟠 | CSV export for Finance verified with correct data | Finance | ⬜ | |
| F8 | 🟡 | Mobile money payment option integrated | Engineering | ⬜ | |

---

## Section 4: Legal & Compliance

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| L1 | 🔴 | Terms & Conditions live and linked from PWA sign-up | Legal/Product | ⬜ | Human-authored only |
| L2 | 🔴 | Privacy Policy live and NDPR-compliant | Legal | ⬜ | |
| L3 | 🔴 | Data processing agreement with payment gateway | Legal | ⬜ | |
| L4 | 🔴 | KYC/AML requirements assessed and process defined | Legal/Finance | ⬜ | |
| L5 | 🟠 | Vendor contracts / SLA agreements drafted | Legal | ⬜ | |
| L6 | 🟠 | Buyer escrow terms clearly communicated in UI | Legal/Product | ⬜ | |
| L7 | 🟡 | Regulatory review of escrow and fund-holding model | Legal | ⬜ | |

---

## Section 5: Customer Readiness

### 5.1 Onboarding & Support

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| C1 | 🔴 | In-app onboarding flow complete (first-time buyer walkthrough) | Product | ⬜ | There is no walkthrough. The Help page and hints on each screen exist |
| C2 | 🔴 | FAQ content live in app | Product | ⬜ | |
| C3 | 🔴 | Support channel active (WhatsApp, phone, in-app) | Ops/Support | ⬜ | |
| C4 | 🔴 | L1 Support team trained and ready | Ops Lead | ⬜ | |
| C5 | 🟠 | In-app messaging (Buyer ↔ Admin) tested and working | QA | ⬜ | |
| C6 | 🟠 | SMS notifications tested for key events (payment, dispatch, delivery) | QA | ⬜ | |
| C7 | 🟡 | NPS / feedback collection mechanism in place | Product | ⬜ | |

### 5.2 Beta Program

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| C8 | 🔴 | Beta cohort recruited (target: 10–20 real buyers across 2–3 personas) | Product/Ops | ⬜ | |
| C9 | 🔴 | At least 3 end-to-end test transactions completed in staging with beta users | Product/QA | ⬜ | |
| C10 | 🟠 | Beta feedback collected and critical issues resolved | Product | ⬜ | |
| C11 | 🟠 | Beta NPS ≥ 40 before full launch | Product | ⬜ | |

---

## Section 6: Go-Live Execution

| # | Priority | Item | Owner | Status | Notes |
|---|----------|------|-------|--------|-------|
| G1 | 🔴 | Go-live runbook written and rehearsed | Engineering/Ops | ⬜ | |
| G2 | 🔴 | Production deploy dry-run completed | DevOps | ⬜ | |
| G3 | 🔴 | Incident communication plan ready (internal + buyer-facing status page) | Ops | ⬜ | |
| G4 | 🔴 | War-room channel and on-call rota set for launch week | Ops/Engineering | ⬜ | |
| G5 | 🟠 | Marketing/comms for launch prepared (social, WhatsApp, email) | Founders | ⬜ | |
| G6 | 🟡 | Press/media outreach plan ready | Founders | ⬜ | |

---

## Sign-Off

Before production launch, the following roles must sign off:

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Product Lead | | | |
| Engineering Lead | | | |
| Ops Lead | | | |
| Finance Lead | | | |
| Legal Counsel | | | |
| Founder | | | |

---

## Post-Launch Watchlist (First 30 Days)

These items are not launch-blockers but must be monitored closely after go-live:

- Payment success rate (target: > 97%)
- Request-to-first-quote time (target: ≤ 24 business hours)
- Dispute rate (target: < 3% of orders)
- On-time delivery rate (target: > 85%)
- Error rate on key endpoints (target: < 0.5%)
- Repeat purchase rate among active buyers (target: ≥ 40% within 60 days)
- NPS survey results (target: ≥ 50 within 30 days)
