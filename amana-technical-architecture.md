# Amana Nigeria – Technical Architecture Document

**Version:** 1.7  
**Date:** February 2026  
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

---

## 2. Overview

This document describes the technical architecture of the Amana Nigeria procurement platform. The platform enables buyers to submit procurement requests, match with vetted vendors, manage quotes and orders, with Amana acting as a merchant of record with escrow protection.

The system is designed for:
- **Scalability:** Handle growth from 100 to 10,000+ daily transactions
- **Security:** Protect sensitive business and financial data
- **Reliability:** Maintain 99.5%+ uptime during business hours
- **Maintainability:** Clear separation of concerns and comprehensive testing
- **Extensibility:** Support new features and integration partners

---

## 3. Architectural Approach

### 3.1 Architecture Style
The system follows a **microservices architecture** with a **monolithic deployment model** initially, transitioning to containerized microservices as scale increases.

- **API Layer:** NestJS-based REST API with role-based access control
- **Database:** PostgreSQL with Prisma ORM for data persistence
- **Frontend:** Next.js 14 with App Router for SSR and static generation
- **Authentication:** JWT-based with refresh token rotation
- **Caching:** Redis for session storage and frequently accessed data
- **File Storage:** AWS S3 for documents and media
- **Notifications:** Multi-channel (SMS, Email, Push) via centralized service

### 3.2 Technology Stack

#### Backend
- **Runtime:** Node.js v20.x LTS
- **Framework:** NestJS 10.x (with built-in dependency injection and modular architecture)
- **Database:** PostgreSQL 15.x with JSONB support for flexible schemas
- **ORM:** Prisma 5.x for type-safe database access
- **Caching:** Redis 7.x for sessions and temporary data
- **Message Queue:** BullMQ for background jobs and processing

#### Frontend
- **Framework:** Next.js 14.x with App Router
- **Runtime:** Node.js v20.x LTS
- **Language:** TypeScript 5.x with strict mode
- **Styling:** Tailwind CSS with custom component library
- **State Management:** Zustand for client-side state
- **API Client:** Custom wrapper around fetch with retry logic
- **UI Components:** Radix UI primitives with custom Amana components

#### Infrastructure
- **Hosting:** Docker containers on AWS ECS/Fargate
- **CDN:** AWS CloudFront for asset delivery
- **Storage:** AWS S3 for documents and images
- **Monitoring:** AWS CloudWatch with custom dashboards
- **CI/CD:** GitHub Actions with automated testing
- **Load Balancing:** AWS Application Load Balancer

#### Security
- **Authentication:** JWT with RSA-256 signing
- **Authorization:** Role-based access control (RBAC)
- **Encryption:** AES-256 for sensitive data at rest
- **API Security:** Rate limiting, input validation, SQL injection prevention
- **Network:** VPC with private/subnets, WAF protection

---

## 4. System Architecture

### 4.1 High-Level Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────────┐
│   Buyer PWA     │    │  Vendor Portal   │    │  Admin Command      │
│                 │    │                  │    │  Center             │
│ • Request       │    │ • Quote Mgmt     │    │                     │
│ • Quotes        │    │ • Line Items     │    │ • Request Mgmt      │
│ • Orders        │    │ • Performance    │    │ • Vendor Mgmt       │
│ • Profile       │    │ • Logistics      │    │ • Quote Mgmt        │
│ • Bundles       │    │ • Docs           │    │ • Order Tracking    │
│ • Logistics     │    │ • Dashboard      │    │ • Logistics Mgmt    │
│ • Finance       │    │ • Finance        │    │ • Bundle Mgmt       │
│ • Disputes      │    │ • Disputes       │    │ • Finance Mgmt      │
│ • Reports       │    │ • Reports        │    │ • Disputes Mgmt     │
└─────────────────┘    └──────────────────┘    │ • Reports Mgmt      │
       │                         │              │ • Analytics         │
       │                         │                        │
       └─────────────────────────┼────────────────────────┘
                                 │
                    ┌─────────────────────────┐
                    │      API Gateway        │
                    │                         │
                    │ • Rate Limiting         │
                    │ • Authentication        │
                    │ • Request Routing       │
                    │ • Monitoring            │
                    └─────────────────────────┘
                                 │
                    ┌─────────────────────────┐
                    │      Amana API          │
                    │                         │
                    │ • Auth Module           │
                    │ • User Management       │
                    │ • Request Module        │
                    │ • Quote Module          │
                    │ • Order Module          │
                    │ • Vendor Module         │
                    │ • Admin Module          │
                    │ • Bundles Module        │
                    │ • Logistics Module      │
                    │ • Finance Module        │
                    │ • Disputes Module       │
                    │ • Reporting Module      │
                    │ • Payment Module        │
                    │ • Notification Module   │
                    └─────────────────────────┘
                                 │
                    ┌─────────────────────────┐
                    │      Data Layer         │
                    │                         │
                    │ • PostgreSQL (Master)   │
                    │ • Redis (Sessions)      │
                    │ • S3 (Documents)        │
                    │ • Queue (BullMQ)        │
                    └─────────────────────────┘
```

### 4.2 Service Decomposition

The application is logically divided into services, each responsible for a distinct business domain:

#### Auth Service
- User registration, login, logout
- JWT generation and validation
- Password reset and MFA management
- Role-based access control

#### User Service
- Profile management
- Contact information updates
- Preferences and settings
- Activity logging

#### Request Service
- Creation and management of procurement requests
- Attachment handling and document management
- Status transitions and notifications
- Search and filtering capabilities

#### Quote Service
- Vendor quote creation and management
- Line item specification and pricing
- Quote comparison and approval workflows
- Validity periods and expiration

#### Order Service
- Order lifecycle management
- Payment processing and escrow
- Fulfillment tracking
- Delivery acceptance and invoicing

#### Vendor Service
- Vendor onboarding and verification
- Category and region management
- Performance tracking and ratings
- Contract and banking details

#### Admin Service
- Dashboard statistics and analytics
- Request management and oversight
- Vendor approval and management
- Quote curation and approval
- Order tracking and fulfillment oversight
- Dispute management
- Financial reconciliation
- Reporting and analytics

#### Bundles Service
- Creation and management of procurement bundles
- Category-specific bundle templates
- Bundle customization and configuration
- Price range and specification management
- Bundle assignment to vendors for fulfillment
- Browse and selection interface for buyers

#### Logistics Service
- Shipment creation and management
- Carrier information and tracking reference management
- Shipment status updates and tracking history
- Delivery scheduling and routing
- Digital proof of delivery functionality
- Exception handling for delivery issues
- Integration with third-party logistics providers
- Shipment tracking timeline and visualization

#### Finance Service
- Escrow payment creation and management
- Payment splitting functionality for multiple recipients
- Escrow release and settlement mechanisms
- Refund processing and management
- Financial reconciliation and reporting
- Balance tracking and financial position monitoring
- Milestone-based payment release workflows
- Automated payment processing and status updates

#### Disputes Service
- Dispute creation and management
- Dispute status tracking and updates
- Evidence submission and attachment handling
- Investigation workflow management
- Resolution and closure procedures
- Dispute analytics and reporting
- Severity classification and escalation procedures
- Legal and compliance integration points

#### Reporting Service
- Dashboard statistics and key metrics aggregation
- Request, order, and revenue reporting
- Vendor performance tracking and analytics
- Dispute trend analysis and insights
- Category-based insights and recommendations
- Date range filtering for reports
- Scheduled report generation
- Export functionality for reports

#### Payment Service
- Integration with payment gateways (Paystack)
- Transaction processing and verification
- Escrow account management
- Refunds and reversals

#### Notification Service
- Multi-channel messaging (SMS, Email, Push)
- Event-driven notifications
- Template management
- Delivery status tracking

#### Agent Service
- Agent registration and profile management
- Authorization and role-based access controls
- Request assistance capabilities
- Agent performance and commission tracking
- Audit logging for agent activities

#### Integration Service
- Third-party API integrations (Paystack, Flutterwave, WhatsApp, SMS)
- Webhook processing and validation
- External API call capabilities
- Payment gateway callback handling
- Multi-provider support framework

#### UnityFund Capital Service
- Funding pool creation and management
- Investment tracking and management
- Capital layer funding for orders
- Investor payout processing
- Capital layer balance monitoring
- Investment return calculations

---

## 5. Detailed API Design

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
1. User registers with email/phone and receives OTP
2. Upon successful verification, JWT access and refresh tokens are issued
3. Access tokens are short-lived (15 minutes) and automatically refreshed
4. Refresh tokens are long-lived (30 days) with rotation on each use
5. All authenticated requests include Authorization: Bearer {token} header

#### Authorization Implementation
- Route-level guards for role-based access control
- Permission checks at service level for data access
- Field-level authorization for sensitive information
- Audit logging for admin and finance operations

---

## 6. Data Architecture

### 6.1 Database Schema (Core Tables)

```
-- Users and Authentication
users (id, email, phone, name, role, mfa_enabled, created_at, updated_at)

-- Procurement Requests
requests (id, buyer_id, category, sub_category, description, 
          delivery_city, delivery_lga, delivery_address, urgency, 
          budget_min, budget_max, status, created_at, updated_at)

-- Vendors
vendors (id, legal_name, cac_number, tin, contact_person, phone, email, 
         categories, regions, vetting_status, tier, performance_score, 
         bank_details, created_at, updated_at)

-- Quotes
quotes (id, request_id, vendor_id, buyer_id, total_amount, currency, 
        valid_until, delivery_window_start, delivery_window_end, 
        payment_terms, status, is_recommended, created_at, updated_at)

-- Orders
orders (id, request_id, quote_id, buyer_id, vendor_id, total_amount, 
        status, escrow_status, created_at, updated_at)

-- Quote Line Items
quote_line_items (id, quote_id, description, quantity, unit, unit_price, 
                  total_price, notes, created_at, updated_at)

-- Bundles
bundles (id, name, category, tier, description, components, 
         price_min_ngn, price_max_ngn, is_active, created_at, updated_at)

-- Shipments
shipments (id, order_id, vendor_id, pickup_address, delivery_address, 
           carrier_name, carrier_phone, tracking_ref, eta, status, 
           verified_at, verified_by, created_at, updated_at)

-- Payments
payments (id, order_id, amount, currency, status, gateway, gateway_metadata, 
          type, idempotency_key, created_at, updated_at)

-- Disputes
disputes (id, order_id, raised_by_id, type, severity, status, description, 
          resolution, resolved_at, resolved_by_id, created_at, updated_at)

-- Agents
agents (id, user_id, daily_cash_limit_ngn, reconciliation_score, created_at)

-- Funding Pools
funding_pools (id, name, description, total_amount, funded_amount, 
               min_investment, max_investment, expected_return_rate, 
               duration_months, status, created_at, updated_at)

-- Investments
investments (id, user_id, pool_id, amount, status, payout_amount, 
             payout_date, created_at, updated_at)

-- Vendor Documents
vendor_documents (id, vendor_id, file_url, file_type, label, uploaded_at)
```

### 6.2 Data Relationships

- Users can submit multiple Requests
- Each Request can have multiple Quotes from different Vendors
- One Quote gets selected to create an Order
- Each Quote consists of multiple Line Items
- Vendors have one-to-many relationships with Quotes and Orders
- Bundles contain multiple Components and can be used to generate Requests
- Orders have one-to-one relationship with Shipments for fulfillment tracking
- Orders have one-to-many relationships with Payments for escrow and settlement
- Orders have one-to-one relationship with Disputes for issue resolution
- Users can have one Agent profile for field operations
- Funding Pools have many Investments from different Users
- Investments belong to one Funding Pool and one User
- Vendors have many Documents for verification and compliance
- Agents can assist with multiple Requests

---

## 7. Security Architecture

### 7.1 Authentication & Authorization

- **JWT Tokens:** RSA-256 signed tokens with 15-minute expiry
- **Password Security:** Bcrypt with salt rounds 12
- **Session Management:** Redis-backed session store with automatic cleanup
- **MFA:** SMS-based OTP with backup codes
- **Role-Based Access:** Fine-grained permissions per user role

### 7.2 Data Protection

- **Encryption at Rest:** AES-256 for sensitive data in database
- **Encryption in Transit:** TLS 1.3 for all communications
- **PII Protection:** Masking of personal information in logs
- **Audit Logging:** All admin operations are logged with timestamps
- **API Security:** Rate limiting, input validation, SQL injection prevention

### 7.3 Infrastructure Security

- **Network:** VPC with private subnets for databases
- **WAF:** AWS Web Application Firewall for common attacks
- **IAM:** Principle of least privilege for all services
- **Monitoring:** Real-time security event detection
- **Backup:** Encrypted database backups with point-in-time recovery

---

## 8. Deployment Architecture

### 8.1 Infrastructure as Code

Infrastructure is managed using AWS CDK with the following components:

- **VPC:** Private subnets with NAT Gateway for outbound traffic
- **ECS Cluster:** Fargate tasks for API and Web applications
- **RDS:** Multi-AZ PostgreSQL instance with read replicas
- **ElastiCache:** Redis cluster for session storage
- **S3:** Encrypted buckets for document storage
- **CloudFront:** CDN for static asset delivery

### 8.2 CI/CD Pipeline

```
GitHub Push → Unit Tests → Integration Tests → Staging Deploy → Production Deploy
```

- **Branch Strategy:** GitFlow with feature branches and pull requests
- **Testing:** 80%+ code coverage requirement for merge
- **Deployment:** Blue-green deployments with automated rollback
- **Monitoring:** Health checks and performance metrics

---

## 9. Performance & Scalability

### 9.1 Performance Targets

- **API Response Time:** < 200ms for 95% of requests
- **Page Load Time:** < 3 seconds for 95% of pages
- **Database Queries:** < 50ms for 95% of queries
- **Image Loading:** < 2 seconds with CDN optimization

### 9.2 Scaling Strategy

- **Vertical Scaling:** Increase instance size during peak periods
- **Horizontal Scaling:** Auto-scaling groups based on CPU/memory metrics
- **Database Scaling:** Read replicas for reporting and search queries
- **Caching:** Redis for frequently accessed data and sessions
- **CDN:** Global content delivery for static assets

---

## 10. Monitoring & Observability

### 10.1 Application Monitoring

- **Metrics:** Custom business and technical metrics
- **Logging:** Structured JSON logs with correlation IDs
- **Tracing:** Distributed tracing for request flows
- **Alerting:** PagerDuty integration for critical issues

### 10.2 Business Intelligence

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

- **Code Quality:** ESLint and Prettier with custom rules
- **Testing:** Jest for unit/integration tests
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

- Implement quote approval workflow for admin team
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

- **Monolith to Microservices:** Start with monolithic architecture, migrate to microservices as complexity grows
- **Database Choice:** PostgreSQL selected for ACID compliance and JSONB support
- **Authentication:** JWT with refresh token rotation for scalability
- **Frontend Framework:** Next.js for SSR capabilities and SEO friendliness
- **Cloud Provider:** AWS for mature ecosystem and Nigerian presence

---