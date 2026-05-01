# Amana Nigeria – Technical Architecture & System Design

**Version:** 1.0  
**Date:** December 2025  
**Owner:** Engineering Lead  
**Audience:** Engineering, DevOps, Security, Architecture Review

---

## 1. Architectural Overview

### 1.1 Design Goals

- Support a **managed procurement marketplace** with strong trust, documentation, and observability.
- Optimise for **Nigeria‑first mobile usage** (low bandwidth, mid/low‑end Android devices).
- Enable **horizontal scalability** as traffic and transaction volumes grow.
- Provide a solid foundation for future capital layers (e.g., UnityFund) without over‑engineering.

### 1.2 High‑Level Components

- **PWA Frontend**  
  - React/Vue (or similar) SPA with PWA capabilities (offline cache, installability).  
  - Serves buyer, agent, and vendor web views.

- **Admin Command Center**  
  - React/Vue web app consuming internal/admin APIs.  
  - Role‑based feature access for Ops, Finance, and Support.

- **API Gateway & Backend Services**  
  - Node.js (NestJS/Express/Koa) or similar framework.  
  - RESTful APIs under `/api/v1/...`.  
  - Authentication via JWT + refresh tokens.  
  - Service modules: Auth, Users, Requests, Quotes, Orders, Vendors, Payments, Logistics, Notifications, Reporting.

- **Database Layer**  
  - Primary relational DB (PostgreSQL) for transactional data.  
  - Schema designed around core entities: User, Vendor, Request, Quote, Order, Shipment, Payment, Dispute, Document.

- **Cache / Session Store**  
  - Redis for session storage, rate limiting, and hot data (e.g., frequently accessed configuration, feature flags).

- **File/Object Storage**  
  - S3‑compatible object storage for PDFs, images, documents, invoices, and media.  
  - Signed URLs for secure upload/download.

- **External Integrations**  
  - Payment gateway(s) (Paystack/Flutterwave or equivalent).  
  - SMS/Email providers.  
  - Optional KYC/identity APIs (e.g., company registration checks).  
  - Future: logistics APIs, UnityFund/Trustee systems.

- **Observability Stack**  
  - Centralised logging (e.g., ELK stack or hosted logs).  
  - Metrics collection (Prometheus/Grafana or hosted equivalent).  
  - Error tracking (Sentry or similar).

---

## 2. Core Domain Model

### 2.1 Key Entities

- **User**  
  - Fields: id, name, phone, email, role (Buyer, VendorUser, Agent, Admin, Finance), status, created_at, updated_at.

- **Vendor**  
  - Fields: id, legal_name, cac_number, tin, contact_details, categories, regions, vetting_status, tier, metrics, created_at, updated_at.

- **Request**  
  - Fields: id, buyer_id, category, sub_category, delivery_location, budget_min, budget_max, urgency, status, created_at, updated_at.  
  - Relationships: has_many Attachments, has_many Quotes.

- **Attachment / Document**  
  - Fields: id, owner_type (Request/Order/Vendor), owner_id, file_url, file_type, description, created_at.

- **Quote**  
  - Fields: id, request_id, vendor_id (or composite for multi‑vendor), total_amount, currency, validity_date, delivery_window_start, delivery_window_end, payment_terms, status.  
  - Relationships: has_many QuoteLineItems.

- **QuoteLineItem**  
  - Fields: id, quote_id, description, quantity, unit, unit_price, total_price, notes.

- **Order**  
  - Fields: id, request_id, quote_id, buyer_id, status, total_amount, currency, created_at, updated_at.  
  - Relationships: has_many Shipments, has_many OrderEvents.

- **Shipment**  
  - Fields: id, order_id, vendor_id, pickup_address, delivery_address, eta, status, carrier_info.

- **Payment / EscrowTransaction**  
  - Fields: id, order_id, external_reference, amount, currency, status (Pending, Paid, Settled, Refunded), gateway, metadata.

- **Dispute**  
  - Fields: id, order_id, raised_by, reason, description, status, created_at, resolved_at.

- **Notification**  
  - Fields: id, user_id, channel, event_type, payload, status, created_at.

---

## 3. API Design

### 3.1 Principles

- RESTful, resource‑oriented endpoints.
- Versioned paths: `/api/v1/...`.
- JWT‑based auth; refresh tokens for session longevity.
- Consistent error schema with `code`, `message`, and optional `details`.
- Idempotent operations where appropriate (e.g., payment webhooks).

### 3.2 Example Endpoint Groups

- **Auth**  
  - `POST /api/v1/auth/signup`  
  - `POST /api/v1/auth/login`  
  - `POST /api/v1/auth/refresh`  
  - `POST /api/v1/auth/logout`

- **Users**  
  - `GET /api/v1/users/me`  
  - `GET /api/v1/users/:id` (Admin only)  
  - `PATCH /api/v1/users/:id` (Admin only)

- **Requests**  
  - `POST /api/v1/requests`  
  - `GET /api/v1/requests` (filter by status, category, etc.)  
  - `GET /api/v1/requests/:id`  
  - `PATCH /api/v1/requests/:id` (Admin)

- **Quotes**  
  - `GET /api/v1/requests/:id/quotes`  
  - `POST /api/v1/requests/:id/quotes` (Admin)  
  - `POST /api/v1/quotes/:id/approve` (Buyer)  
  - `POST /api/v1/quotes/:id/reject`

- **Orders**  
  - `GET /api/v1/orders`  
  - `GET /api/v1/orders/:id`  
  - `POST /api/v1/orders/:id/status` (Admin)

- **Vendors**  
  - `POST /api/v1/vendors` (Admin)  
  - `GET /api/v1/vendors`  
  - `GET /api/v1/vendors/:id`  
  - `PATCH /api/v1/vendors/:id` (Admin)

- **Payments**  
  - `POST /api/v1/payments/initialize`  
  - `POST /api/v1/payments/webhook`  
  - `GET /api/v1/payments/:id`

- **Disputes**  
  - `POST /api/v1/orders/:id/disputes`  
  - `GET /api/v1/disputes`  
  - `PATCH /api/v1/disputes/:id` (Admin)

- **Admin Reporting**  
  - `GET /api/v1/admin/metrics/overview`  
  - `GET /api/v1/admin/metrics/disputes`  
  - `GET /api/v1/admin/metrics/vendors`

---

## 4. Security & Compliance Design

### 4.1 Authentication & Sessions

- JWT access tokens with short TTL (e.g., 15–30 minutes).
- Refresh tokens stored securely (HTTP‑only cookies or secure storage in app).
- Mandatory MFA for Admin and Finance roles.

### 4.2 Authorization

- Role‑based access control (RBAC) enforced at API layer.
- Fine‑grained permissions for sensitive actions (refunds, manual settlements, vendor status changes).

### 4.3 Data Protection

- HTTPS/TLS enforced between clients and API; no plain HTTP.
- Encryption at rest for sensitive fields (e.g., API keys, tokens) using KMS.
- Strict separation between production and non‑production data.

### 4.4 Audit & Logging

- Capture audit logs for critical actions: login, role changes, refunds, settlements, vendor status changes, dispute resolutions.
- Store logs in a write‑once or tamper‑evident manner where feasible.

---

## 5. Performance, Scalability & Reliability

### 5.1 Performance Targets

- Support at least **5,000 concurrent users** in MVP with p95 latency < 500ms for key endpoints.
- First meaningful interaction for PWA ≤ 3 seconds on common Nigerian mobile networks under normal load.

### 5.2 Scalability Approach

- Stateless backend services behind a load balancer.
- Horizontal scaling at the application tier.
- Read replicas for PostgreSQL once read load increases.
- Caching frequently accessed reference data in Redis.

### 5.3 Availability & Resilience

- Target 99.5% availability for MVP; design for 99.9% for core services over time.
- Graceful degradation: if a payment gateway is down, system should allow quote creation and show clear messaging on payment options.
- Implement circuit breakers and retries for external services.

### 5.4 Backup & Recovery

- Automated daily backups for PostgreSQL with point‑in‑time recovery where possible.
- RPO ≤ 1 hour and RTO ≤ 4 hours for MVP.

---

## 6. DevOps & Environments

### 6.1 Environments

- **Development:** local + shared dev environment.  
- **Staging:** production‑like environment for UAT and performance testing.  
- **Production:** live environment with strict access control.

### 6.2 CI/CD

- Pipeline stages: Lint → Unit Tests → Integration Tests → Build → Deploy to Staging → Manual Approval → Deploy to Production.
- Blue/green or rolling deployments to reduce downtime.
- Automated rollback strategy on failed health checks.

### 6.3 Infrastructure as Code

- Use Terraform/CloudFormation (or equivalent) for provisioning compute, DB, networking, and storage.
- All infra code stored in version control with review processes.

---

## 7. Observability & Incident Management

### 7.1 Monitoring

- Metrics:
  - Latency and error rates per endpoint.  
  - Request/quote/order funnel metrics.  
  - Payment success/failure rates.  
  - DB health and resource utilisation.

### 7.2 Alerting

- Alert on:
  - Elevated error rates.  
  - Slow response times.  
  - Payment gateway errors.  
  - Unusual spike in disputes.

### 7.3 Incident Response

- Standard playbook: detect → classify (P1–P3) → assign incident commander → mitigate → communicate → post‑mortem.

---

## 8. Future Extensions (Technical)

- Modularisation of services into more independent microservices as scale demands.
- Data warehouse for analytics and machine learning scenarios (e.g., vendor scoring, price benchmarks).
- Stronger integration with trustee/UnityFund systems via secure APIs.
- Support for streaming and “Oracle Ledger”‑style immutable logs for high‑value projects.

This document should be kept in sync with the **PRD**, **BRD**, and **DevOps/QA** documents as the platform evolves.
