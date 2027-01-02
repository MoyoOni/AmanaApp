# Amana Nigeria – Technical Architecture Document

**Version:** 1.8  
**Date:** January 2027  
**Author:** Technical Lead  
**Approver:** CTO  
**Stakeholders:** Engineering Team, Product Lead, Operations

---

## 1. Document Control

| Version | Date | Author | Changes |
|--------|------|---------|----------|
| 1.0 | Jan 2026 | Technical Lead | Initial architecture |
| 1.1 | Jan 2026 | Technical Lead | Added vendor portal & quote management |
| 1.2 | Feb 2026 | Technical Lead | Added admin command center |
| 1.3 | Feb 2026 | Technical Lead | Added bundles & catalogs feature |
| 1.4 | Feb 2026 | Technical Lead | Added logistics & fulfillment feature |
| 1.5 | Feb 2026 | Technical Lead | Added finance & escrow feature |
| 1.6 | Feb 2026 | Technical Lead | Added dispute resolution feature |
| 1.7 | Feb 2026 | Technical Lead | Added reporting & analytics feature |
| 1.8 | Jan 2027 | Technical Lead | Corrected against the code; parts that are not built are marked **Planned** |

---

## 2. Overview

> **How to read this document:** it describes the code as it is in January 2027. Anything marked **Planned** is a goal and does not exist yet. Open work is tracked in `amana-product-backlog.md`; task numbers such as AM-040 refer to it.

This document describes the technical architecture of the Amana Nigeria procurement platform. The platform enables buyers to submit procurement requests, match with vetted vendors, manage quotes and orders, with Amana acting as a merchant of record with escrow protection.

The design goals are below. None of the figures has been measured yet.
- **Scalability:** Handle growth from 100 to 10,000+ daily transactions
- **Security:** Protect sensitive business and financial data
- **Reliability:** Maintain 99.5%+ uptime during business hours
- **Maintainability:** Clear separation of concerns and comprehensive testing
- **Extensibility:** Support new features and integration partners

---

## 3. Architectural Approach

### 3.1 Architecture Style
The system is a **modular monolith**: one NestJS API, divided into modules by business domain, with one PostgreSQL database. Splitting it into services is a later option, not current work.

- **API Layer:** NestJS REST API under `/api/v1`, with role-based access control
- **Database:** PostgreSQL with Prisma ORM
- **Frontend:** Next.js with App Router. One app serves buyers, vendors and staff
- **Authentication:** JWT access tokens with refresh token rotation
- **Redis:** short-lived sign-in data only (two-factor sessions and password reset tokens)
- **File Storage:** Request files and order documents, in a private S3 bucket. Buyers and staff open them through links that expire after 5 minutes. Delivery proof, dispute evidence and vendor documents are kept there too
- **Notifications:** messages in the app, email through Resend and SMS through Termii (section 4.3). Email and SMS stay off until their keys are set

### 3.2 Technology Stack

#### Backend
- **Runtime:** Node.js 20 or later
- **Framework:** NestJS 10.x
- **Database:** PostgreSQL 15.x
- **ORM:** Prisma 6.x
- **Redis:** 7.x, through ioredis
- **Scheduled jobs:** `@nestjs/schedule`, inside the API process. One job runs each hour and expires overdue quotes. There is no message queue

#### Frontend
- **Framework:** Next.js 15.x with App Router, React 19
- **Language:** TypeScript 5.x with strict mode
- **Styling:** Tailwind CSS 4 with shared components in `packages/ui`
- **State Management:** TanStack Query for server data, Zustand for the signed-in user
- **API Client:** Axios. It renews an expired access token once and repeats the request
- **Installable app:** `next-pwa`, in production builds only. The request form and My Requests open without a connection. A request or draft made offline stays in the browser's local storage and is sent when the connection returns. Pages and code are stored on the device; API answers are not

#### Repository
- **Workspace:** pnpm monorepo with `apps/web`, `apps/api`, and `packages/core`, `packages/ui` and `packages/config`
- **Staff pages:** in `apps/web` under `/admin`. The separate placeholder app was removed (D-10)

#### Infrastructure
- **Local:** `docker-compose.yml` runs PostgreSQL, Redis and SeaweedFS (S3-compatible file storage)
- **CI/CD:** GitHub Actions (section 8.2)
- **Hosting:** **Planned** (ENG-01): AWS ECS/Fargate behind an Application Load Balancer, with CloudFront, S3 and CloudWatch. The repository has no infrastructure code and no Docker files for the apps

#### Security
- **Authentication:** JWT signed with HMAC SHA-256 (HS256), with separate secrets for access and refresh tokens
- **Authorization:** Role-based access control (RBAC)
- **API Security:** Rate limiting, input validation, and parameterised queries through Prisma
- **Planned:** encryption at rest, private network and WAF, with hosting (ENG-01)

---

## 4. System Architecture

### 4.1 High-Level Architecture

```
┌────────────────────────────────────────────────────────────┐
│                  apps/web (Next.js PWA)                    │
│                                                            │
│   Buyer pages         Vendor pages        Staff pages      │
│   /dashboard          /vendor             /admin           │
│   /requests /bundles                                       │
└────────────────────────────────────────────────────────────┘
                             │  HTTPS, /api/v1
┌────────────────────────────────────────────────────────────┐
│                    apps/api (NestJS)                       │
│                                                            │
│   Every request: rate limit → sign-in → role → validation  │
│   Every signed-in change: activity log                     │
│                                                            │
│   auth · users · requests · quotes · orders · vendors      │
│   admin · bundles · logistics · finance · disputes         │
│   reporting · integrations · agents · unityfund · health   │
│   (payments is an empty module)                            │
└────────────────────────────────────────────────────────────┘
              │                              │
┌──────────────────────────┐   ┌──────────────────────────────┐
│   PostgreSQL (Prisma)    │   │   Redis                      │
│   All business data and  │   │   Two-factor sessions and    │
│   refresh tokens         │   │   password reset tokens      │
└──────────────────────────┘   └──────────────────────────────┘
```

There is no separate API gateway.

### 4.2 Modules

Each module is in `apps/api/src/modules/`.

| Module | What it does now | Planned or missing |
|---|---|---|
| `auth` | Sign-up, sign-in, token renewal, sign-out, two-factor setup and sign-in, password reset by email | — |
| `users` | User list and details, role changes, switching accounts off and on, staff invitations, resetting a lost authenticator | Preferences |
| `requests` | Drafts, submission, editing until review starts, cancelling, rejecting a quote, asking for changes to one | — |
| `files` | Adding, opening and removing request files, order documents and dispute evidence | — |
| `quotes` | Vendor invitations, drafts, line items, sending, cancelling, hourly expiry | — |
| `orders` | Order from an approved quote, status steps, cancelling by the buyer before payment, fulfilment progress, tracking, messages between buyer and Amana | Buyer payment (AM-020) |
| `vendors` | Applications with documents, staff checks before approval, profile data, and bank details with their history | Performance and tiers (AM-050) |
| `admin` | Dashboard figures, staff lists, request review, vendor invitations, sharing quotes with buyers, status changes | — |
| `bundles` | Bundle list, details and management | — |
| `logistics` | Shipments, status history, delivery verification | Carrier integrations, proof-of-delivery files |
| `finance` | Payments and totals, fee calculation, vendors to pay, recording payouts, refund routes, reconciliation export | Sending transfers from the app |
| `disputes` | Reporting, replies per side, evidence, settling with or without a refund, figures | Time limits (D-11), responsible party (AM-050) |
| `reporting` | Reports in section 5.1 | Scheduled reports, export |
| `integrations` | Starting a Paystack payment, moving the order to Paid on a signed confirmation, asking about unconfirmed payments every 15 minutes, refunds (`refunds.service.ts`) | Paystack's newer `Paystack-Signature` header |
| `payments` | Empty | AM-020 |
| `notifications` | Messages in the app, by email and by SMS | Choosing which messages to get; WhatsApp |
| `agents` | Registration, profile, cash limit | Cash collection is switched off (AM-005) |
| `unityfund` | Creating and listing funding pools | Investing is switched off (AM-006) |
| `health` | Health check | — |

### 4.3 From Request to Delivery

1. A buyer submits a request. Until staff start the review, the buyer can still edit it.
2. Staff turn the description into an item list, complete a checklist and mark the request ready for sourcing.
3. Staff invite vendors, with a deadline. Vendors see only the requests they are invited to.
4. Vendors send quotes to Amana. Staff choose which ones the buyer sees.
5. The buyer approves a quote, which creates the order.
6. Work starts only after payment: until then the API refuses new shipments and progress updates.
7. Staff approve the delivery by choosing at least one photo or signed note from the order's documents. The order becomes Delivered.
8. Finance transfers the total minus 5% from the bank and records the reference. The payment becomes Settled and the order Closed. The API refuses this while a dispute is open or its agreed refund has not been made, if the money received does not match the total, or if the same person approved the delivery.

**Cancelling:** a buyer can cancel a sent request until they approve a quote, and then the order until it is paid. Before it cancels an order, the API asks Paystack whether a payment has just been made. If money still arrives for a cancelled order, the payment is recorded and Finance can refund it.

**Lost confirmations:** every 15 minutes the API asks Paystack about payments from the last 7 days that are still Pending, and records the paid ones with the same checks as a signed confirmation.

**Refunds:** Finance can refund a Paystack payment in full or in part until the vendor is paid. The refund is saved in `refunds` before Paystack is asked. If Paystack's answer is lost, the refund stays open and blocks the payout until Finance or a signed Paystack message makes the API ask Paystack again. A full refund before delivery cancels the order as soon as Paystack accepts it. A full refund after delivery makes the order Refunded once the money has gone back. After a partial refund, the payout in step 8 is what is left minus 5%. Refunds and payouts lock the order, so they cannot both count the same money.

**Disputes:** a buyer, vendor or Admin can report a problem from payment until the order is closed. The order becomes Disputed and its earlier status is saved in `heldStatus`. An Admin settles it with an outcome, which puts the order back to that status. An agreed refund is saved on the dispute. Finance makes it, and the payout waits for it. Each side sees only its own conversation with Amana, and the vendor sees the buyer's evidence only when staff share it.

**Vendor applications:** the applicant uses a buyer account, and approval turns it into a vendor account. The API refuses approval until the CAC certificate, the contact person's ID and all four staff checks are there. Changing the details or removing a document clears the checks.

**Bank details:** only the vendor can save them, with their password. Each change is kept in `vendor_bank_changes`, and the API refuses a payout until Finance has confirmed the latest one by phone.

**Messages:** a change and the messages about it are saved in one transaction, in `notifications`. Every minute the API sends the waiting emails and SMS. A failed one is tried six times over about two and a half hours. The texts are in `notifications/messages.ts`. SMS is only for payment, dispatch, delivery and disputes, and its texts avoid links and special characters, which would cut an SMS from 160 to 70 characters. Staff are told in the app only.

Steps 7 and 8 cannot be done by changing the status by hand. Allowed status steps are defined once, in `packages/core/src/enums.ts`. Changes to requests and quotes are kept in `status_changes`, and changes to orders in `order_events`.

---

## 5. Detailed API Design

All paths below start with `/api/v1`. Outside production, the API lists every endpoint at `/api/docs`.

### 5.1 Reporting Module Endpoints

The Reporting Module provides functionality for comprehensive business intelligence and analytics. Endpoints have role-based access control:

#### Report Generation
```
GET /reports/dashboard (Admin/Finance)
Response: {
  total: {
    requests: number,
    quotes: number,
    orders: number,
    payments: number,
    vendors: number,
    buyers: number
  },
  recent: {
    requests: number,
    orders: number,
    payments: number
  },
  breakdowns: {
    requests: Array<{ status: string, _count: number }>,
    quotes: Array<{ status: string, _count: number }>,
    orders: Array<{ status: string, _count: number }>,
    vendors: Array<{ status: string, _count: number }>
  }
}

GET /reports/requests?fromDate&toDate (Admin/Finance)
Response: Array<Request>

GET /reports/orders?fromDate&toDate (Admin/Finance)
Response: {
  orders: Array<Order>,
  totalValue: number,
  count: number
}

GET /reports/revenue?fromDate&toDate (Admin/Finance)
Response: {
  totalRevenue: number,
  dailyRevenue: Record<string, number>,
  payments: Array<Payment>,
  count: number
}

GET /reports/vendor-performance?fromDate&toDate (Admin/Finance)
Response: Array<{
  id: string,
  legalName: string,
  contactName: string,
  status: string,
  totalOrders: number,
  totalRevenue: number,
  totalQuotes: number,
  quoteConversionRate: number
}>

GET /reports/disputes?fromDate&toDate (Admin/Finance)
Response: {
  disputes: Array<Dispute>,
  byStatus: Record<string, number>,
  byType: Record<string, number>,
  count: number
}

GET /reports/top-categories?fromDate&toDate (Admin/Finance)
Response: Array<{ category: string, count: number }>
```

### 5.2 Security Implementation

#### Authentication Flow
1. A buyer signs up with name, email, phone and password, and is signed in. Phone numbers are not confirmed (decision D-05)
2. Signing in returns an access token and a refresh token
3. Access tokens last 15 minutes and refresh tokens 7 days by default
4. Each renewal replaces the refresh token. Refresh tokens are stored in PostgreSQL, at most 5 per user
5. All authenticated requests include the `Authorization: Bearer {token}` header
6. The web app keeps both tokens in the browser's local storage

#### Authorization Implementation
- Every route needs a signed-in user unless it is marked public
- Route-level guards check the role
- The account is checked on every request, so deactivating a user takes effect at once
- Services limit buyers and vendors to their own records
- Password hashes, two-factor secrets, vendor bank details and staff notes are left out of query results unless the code asks for them
- Buyers see only a vendor's business name

---

## 6. Data Architecture

### 6.1 Database Schema

`apps/api/prisma/schema.prisma` is the source for the database. Column names are in camelCase, as in the schema. Amounts are whole naira.

```
-- Users and sign-in
users (id, email, phone, name, passwordHash, role, mfaEnabled, mfaSecret,
    isActive, sessionsEndedAt, createdAt, updatedAt)
refresh_tokens (id, userId, token, expiresAt, createdAt)
audit_logs (id, actorId, action, resource, resourceId, metadata, ipAddress,
    createdAt)

-- Vendors
vendors (id, userId, legalName, cacNumber, tin, contactName, contactEmail,
    contactPhone, categories, regions, bankName, bankAccountNo,
    bankAccountName, status, tier, onTimeRate, defectRate, disputeRate,
    totalOrders, references, submittedAt, vettingNote, createdAt, updatedAt)
vendor_documents (id, vendorId, fileUrl, fileType, fileName, sizeBytes, label,
    uploadedAt)
vendor_checks (vendorId, kind, checkedById, checkedAt)

-- Requests and bundles
requests (id, number, buyerId, category, subCategory, description,
    deliveryAddress, deliveryCity, deliveryLga, deliveryLat, deliveryLng,
    budgetMin, budgetMax, urgency, status, internalNotes, checks, bundleId,
    createdAt, updatedAt)
request_items (id, requestId, position, description, quantity, unit,
    specification)
attachments (id, requestId, orderId, shipmentId, disputeId, fileUrl, fileType,
    fileName, sizeBytes, description, uploadedBy, sharedWithVendors,
    isDeliveryProof, createdAt)
bundles (id, name, category, tier, description, components, priceMinNgn,
    priceMaxNgn, addOns, capacity, deliveryTime, notIncluded, isActive,
    createdAt, updatedAt)

-- Sourcing and quotes
rfqs (id, requestId, vendorId, sentAt, deadline, respondedAt, notes)
quotes (id, requestId, vendorId, totalAmount, currency, validUntil,
    deliveryWindowStart, deliveryWindowEnd, paymentTerms, status,
    isRecommended, adminNotes, buyerNotes, rejectionReason,
    changeRequest, sharedAt,
    createdAt, updatedAt)
quote_line_items (id, quoteId, description, quantity, unit, unitPrice,
    totalPrice, notes)
status_changes (id, requestId, quoteId, actorId, fromStatus, toStatus,
    createdAt)

-- Orders and delivery
orders (id, number, requestId, quoteId, buyerId, status, totalAmount,
    currency, createdAt, updatedAt)
order_events (id, orderId, actorId, event, metadata, createdAt)
messages (id, orderId, senderId, body, readAt, createdAt)
shipments (id, orderId, vendorId, pickupAddress, deliveryAddress, carrierName,
    carrierPhone, trackingRef, eta, status, verifiedAt, verifiedBy, createdAt,
    updatedAt)
shipment_events (id, shipmentId, status, actorId, createdAt)

-- Money and disputes
payments (id, orderId, externalReference, amount, currency, status, gateway,
    gatewayMetadata, type, idempotencyKey, createdAt, updatedAt)
payouts (id, orderId, vendorId, amount, fee, currency, reference, bankName,
    bankAccountNo, bankAccountName, releasedById, createdAt)
disputes (id, orderId, raisedById, type, severity, status, description,
    heldStatus, outcome, refundAmount, refundTotal, resolution, resolvedAt,
    resolvedById, createdAt, updatedAt)
dispute_replies (id, disputeId, side, authorId, body, createdAt)

notifications (id, userId, channel, event, payload, status, sentAt, attempts,
    sendAfter, readAt, createdAt)

-- No screens yet
agents (id, userId, dailyCashLimitNgn, reconciliationScore, createdAt)
"FundingPool" (id, name, description, totalAmount, fundedAmount,
    minInvestment, maxInvestment, expectedReturnRate, durationMonths, status,
    createdAt, updatedAt)
"Investment" (id, userId, poolId, amount, status, payoutAmount, payoutDate,
    createdAt, updatedAt)
```

### 6.2 Data Relationships

- A User can have many Requests and Orders, and one Vendor or Agent profile
- A Request has many Request Items, Invitations (`rfqs`) and Quotes
- A Vendor is invited to a Request at most once
- A Quote belongs to one Request, has many Line Items and becomes at most one Order. The Order's vendor is the Quote's vendor
- A Bundle can be the starting point of many Requests
- An Order has many Shipments, Payments, Disputes, Messages and Events
- A Shipment has many Shipment Events, one for each status change
- An Attachment can belong to a Request, Order, Shipment or Dispute
- A Vendor has many Documents for verification
- A Funding Pool has many Investments, each from one User

---

## 7. Security Architecture

### 7.1 Authentication & Authorization

- **JWT Tokens:** HS256, 15-minute access tokens
- **Password Security:** Bcrypt with 10 salt rounds
- **Sessions:** Refresh tokens in PostgreSQL. Resetting a password removes all of a user's refresh tokens
- **MFA:** Authenticator app codes (TOTP). Required for Admin and Finance, optional for everyone else. There are no backup codes and no SMS codes. Another Admin can reset a lost authenticator, which ends all of that person's sessions at once
- **Role-Based Access:** Buyer, Vendor, Agent, Admin, Finance and Investor. The role is read from the database on each request. Finance can change only refunds, payouts and bank confirmations; Admin can change everything else

### 7.2 Data Protection

- **Input validation:** Unknown, missing and wrong fields are refused on every route that takes data
- **Files:** At most 10 MB each and 20 per request, order or application. In a dispute, each person can add 20. The content must match the type. There is no virus scan
- **Contact details:** Phone numbers and emails that a buyer or vendor types into a text field are hidden from the other side. Staff see the original
- **Rate limiting:** 100 requests a minute per IP address, and 3 to 5 on sign-in, two-factor and password reset routes
- **Activity log:** Changes by signed-in users are saved in `audit_logs` with the person, time and IP address, but without the submitted data. Sign-in events are logged separately
- **Browser headers:** The web app sends HSTS, frame, content type, referrer and permissions headers
- **Planned:** encryption at rest, TLS at the load balancer, and masking of personal information in logs

### 7.3 Infrastructure Security

**Planned** with hosting (ENG-01):

- **Network:** VPC with private subnets for databases
- **WAF:** AWS Web Application Firewall for common attacks
- **IAM:** Principle of least privilege for all services
- **Monitoring:** Real-time security event detection
- **Backup:** Encrypted database backups with point-in-time recovery

---

## 8. Deployment Architecture

### 8.1 Infrastructure as Code

**Planned** (ENG-01). The repository has no infrastructure code yet, and the tool is not chosen: this document named AWS CDK, while `CLAUDE.md` names Terraform or CloudFormation. The target is:

- **VPC:** Private subnets with NAT Gateway for outbound traffic
- **ECS Cluster:** Fargate tasks for API and Web applications
- **RDS:** Multi-AZ PostgreSQL instance with read replicas
- **ElastiCache:** Redis for short-lived sign-in data
- **S3:** Encrypted buckets for document storage
- **CloudFront:** CDN for static asset delivery

### 8.2 CI/CD Pipeline

On every pull request to `main` or `staging`, GitHub Actions runs:

- Lint, type checks and unit tests
- A test of the whole buying flow, from sign-up to payout, on a temporary database and Redis
- A check that the migrations apply to an empty database and match the schema
- A scan for critical vulnerabilities in packages, and CodeQL

After a merge to `main`, the workflow goes on to staging and then production. These steps cannot work yet, because they need the missing infrastructure files (ENG-01).

**Planned:**

- A named person approves each production deploy (AM-011)
- At least 80% test coverage on critical services, enforced in CI (ENG-03)
- Blue-green deployments and a working rollback. The current rollback job does nothing (ENG-05)

---

## 9. Performance & Scalability

### 9.1 Performance Targets

These are targets. They have not been measured.

- **API Response Time:** < 200ms for 95% of requests
- **Page Load Time:** < 3 seconds for 95% of pages
- **Database Queries:** < 50ms for 95% of queries
- **Image Loading:** < 2 seconds with CDN optimization

### 9.2 Scaling Strategy

**Planned.** Today, staff lists load in pages of 20, and nothing is cached in Redis.

- **Vertical Scaling:** Increase instance size during peak periods
- **Horizontal Scaling:** Auto-scaling groups based on CPU/memory metrics
- **Database Scaling:** Read replicas for reporting and search queries
- **Caching:** Redis for frequently accessed data and sessions
- **CDN:** Global content delivery for static assets

---

## 10. Monitoring & Observability

### 10.1 Application Monitoring

- **Logging:** Structured JSON logs through Pino, with a request ID
- **Health check:** `GET /api/v1/health`

**Planned:**

- **Error tracking:** the API reports its own failures to Sentry when `SENTRY_DSN` is set, without names, request contents or addresses' query parts. There is no account yet (ENG-04)
- **Metrics:** Custom business and technical metrics
- **Tracing:** Distributed tracing for request flows
- **Alerting:** PagerDuty integration for critical issues

### 10.2 Business Intelligence

Staff have dashboard figures and the reports in section 5.1. The rest is **Planned**:

- **Dashboards:** Real-time metrics for operations team
- **Reporting:** Daily/weekly/monthly business reports
- **Analytics:** User behavior and conversion funnel analysis
- **A/B Testing:** Framework for feature experimentation

---

## 11. Compliance & Standards

### 11.1 Regulatory Compliance

- **Data Protection:** NDPR (Nigeria Data Protection Regulation) compliance
- **Financial Services:** CBN guidelines for escrow and payment processing
- **Corporate Law:** CAC requirements for business operations
- **Tax Compliance:** FIRS guidelines for transaction reporting

### 11.2 Development Standards

- **Code Quality:** ESLint and Prettier
- **Testing:** Jest for the API. The web app has no tests yet
- **Documentation:** Comprehensive API and architecture docs
- **Security:** OWASP Top 10 compliance

---

## 12. Risk Assessment & Mitigation

### 12.1 Technical Risks

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Database downtime | High | Low | Multi-AZ setup, automated backups |
| Security breach | High | Medium | Penetration testing, audit logs |
| Performance degradation | Medium | Medium | Load testing, monitoring |
| Third-party service failure | Medium | High | Circuit breakers, fallbacks |

### 12.2 Business Risks

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Vendor fraud | High | Medium | Vetting process, escrow protection |
| Payment failures | Medium | Medium | Multiple payment providers |
| Regulatory changes | High | Low | Legal review, compliance team |
| Competition | Medium | High | Differentiation, customer loyalty |

---

## 13. Evolution Plan

### 13.1 Immediate Enhancements (Next 3 Months)

- Enhance vendor performance tracking and scoring
- Add advanced filtering and search for admin operations
- Introduce automated vendor vetting based on criteria
- Enhance reporting with custom date ranges and filters
- Improve bundle recommendation algorithms based on user behavior
- Integrate with third-party logistics providers for real-time tracking
- Implement automated escrow release based on delivery confirmation
- Develop dispute prevention mechanisms based on analytics
- Add predictive analytics for demand forecasting

### 13.2 Future Considerations (3-12 Months)

- Migration to containerized microservices
- Introduction of ML for quote matching and fraud detection
- Enhanced vendor management with automated performance tracking
- Advanced analytics with predictive capabilities
- Integration APIs for enterprise customers

---

## 14. Appendices

### A. Glossary of Terms

- **BOQ:** Bill of Quantities - detailed specification of materials/resources
- **Escrow:** Third-party holding of funds until conditions are met
- **LGA:** Local Government Area in Nigeria
- **MFA:** Multi-Factor Authentication
- **RBAC:** Role-Based Access Control
- **SLA:** Service Level Agreement
- **SOW:** Statement of Work

### B. Decision Log

- **Monolith to Microservices:** Start with a modular monolith; consider microservices if complexity requires it
- **Database Choice:** PostgreSQL selected for ACID compliance and JSONB support
- **Authentication:** JWT with refresh token rotation for scalability
- **Frontend Framework:** Next.js for SSR capabilities and SEO friendliness
- **Cloud Provider:** AWS for mature ecosystem and Nigerian presence

---