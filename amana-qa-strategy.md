# Amana Nigeria – QA & Testing Strategy

**Version:** 1.0  
**Date:** December 2025  
**Owner:** QA Lead / Engineering Lead  
**Audience:** Engineering, QA, Product

---

## 1. Objectives

- Ensure the Amana platform is **reliable, secure, and usable** for MVP launch and beyond.
- Catch defects early via a structured **test pyramid** approach.
- Validate that the system meets **functional and non‑functional** requirements (performance, security, usability).

---

## 2. Test Pyramid & Scope

### 2.1 Unit Tests

- Coverage of core business logic: request validation, quoting rules, status transitions, fee calculations.
- Aim for ≥ 80% line and branch coverage for critical services.

### 2.2 Integration Tests

- API endpoint tests exercising multiple components: DB, cache, external services stubs.
- Key flows:
  - Auth and role enforcement.  
  - Request creation and retrieval.  
  - Quote creation, approval, and order creation.  
  - Payment initialisation and webhook handling (with mocked gateways).  
  - Vendor lifecycle (vetting, activation, deactivation).

### 2.3 End‑to‑End (E2E) Tests

- Automate browser‑level tests for critical user journeys:
  - Buyer: sign‑up → create request → approve quote → pay → view order status.  
  - Admin: login → normalise request → source and create quote → mark fulfilment.  
  - Vendor (Phase 2): view order → update status.  
  - Agent: create request on behalf of buyer (if included in MVP scope).

- Use headless browser frameworks (e.g., Playwright, Cypress) with mock/stubbed external services.

---

## 3. Non‑Functional Testing

### 3.1 Performance & Load Testing

- Simulate peak loads close to MVP targets (e.g., 5,000 concurrent users, high request/quote/order activity).
- Measure p95 and p99 latencies for key endpoints.
- Identify bottlenecks and regressions across releases.

### 3.2 Security Testing

- Static Application Security Testing (SAST) integrated into CI for backend and frontend codebases.
- Dependency scanning for known vulnerabilities.
- Basic dynamic security tests:
  - Authentication and session management.  
  - Authorisation checks (role bypass attempts).  
  - Input validation and XSS/SQL injection tests.

- Periodic manual security review of critical flows (auth, payments, admin actions).

### 3.3 Usability Testing

- Task‑based tests with representative users (contractors, church admins, SME owners) using interactive prototypes or staging.
- Focus on:
  - Request creation clarity.  
  - Bundle comprehension and selection.  
  - Understanding of trust cues (escrow, vetted vendors).  
  - Error and offline messaging.

- Collect both quantitative (task completion rate, time on task) and qualitative feedback.

---

## 4. Test Data & Environments

- **Staging environment** mirrors production as closely as possible (infrastructure, configuration, DB schema).
- Use anonymised or synthetic test data; do not copy production data into lower environments without proper masking.
- Separate credentials and API keys for staging and production.

---

## 5. Release Gates & Quality Criteria

- All unit and integration tests passing in CI.
- E2E smoke suite passing on staging.
- No open **Critical** or **High** severity defects for the release scope.
- Performance tests show no severe degradation versus previous releases.
- Security scans show no unmitigated high‑risk findings.

---

## 6. Regression Strategy

- Maintain a regression test suite covering:
  - Auth, request flow, quote approval, order creation, payment flow, basic reporting.  
  - Admin operations for vendor management and dispute handling.

- Run regression suite before every major release and after major refactors.

---

## 7. Bug Reporting & Triage

- Centralised issue tracker (Jira or equivalent) with standard fields: summary, steps to reproduce, environment, severity, screenshots/logs.
- Triage rhythm (e.g., twice weekly) including Product and Engineering.
- Severity guidelines:
  - **Critical:** system down, data corruption, payment failures.  
  - **High:** major feature broken, no workaround.  
  - **Medium:** feature partially broken, workaround exists.  
  - **Low:** cosmetic issues and minor UX problems.

---

## 8. Continuous Improvement

- Track key QA metrics: defect escape rate, mean time to resolution, flaky test ratio.
- Regularly review post‑mortems from incidents and incorporate learnings into tests.
- Update the test suite as new modules (e.g., advanced bundles, agent mode, UnityFund integrations) are introduced.

This QA & Testing Strategy complements the **Technical Architecture**, **PRD**, and **DevOps** documentation to ensure Amana’s platform quality over time.
