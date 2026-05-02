# Amana Nigeria – Product Development Backlog & Roadmap

**Version:** 1.2 (Visual Accessibility Update)  
**Date:** May 2026  
**Owner:** Product Lead (Ilu)  
**Stakeholders:** Founders, Engineering, Operations, Finance

---

## 📊 Priority & Status Legend

| Priority Symbol | Meaning | | Status Symbol | Meaning |
|---|---|---|---|---|
| 🔴 **P0** | **Critical:** Core product fails without this | | ✅ | **Complete** |
| 🟠 **P1** | **Important:** High business value | | 🔄 | **In Progress** |
| 🟡 **P2** | **Valuable:** Good to have, incremental value | | ⬜ | **Not Started** |
| 🟢 **P3** | **Nice to Have:** Future enhancement | | 🚫 | **Blocked** |

```text
Product Backlog Completion: [████████████████████] 100%

🔴 Critical Phases (P0):   6 / 6 complete
🟠 Important Phases (P1):  3 / 3 complete
🟡 Valuable Phases (P2):   4 / 4 complete
🟢 Nice-to-Have (P3):      2 / 2 complete
```

---

## 1. Overview

This document captures the prioritized product development backlog for Amana Nigeria, organized in phases with clear acceptance criteria and success metrics. The product roadmap balances user value, technical complexity, and business impact.

The product development approach is **incremental and iterative**, with early focus on core procurement workflows, then expansion to financing, logistics, and advanced vendor management features.

---

## 2. Product Phases & Features

### Phase 1: Buyer Request Intake
> **Objective:** Enable buyers to submit procurement requests via PWA with basic documentation upload and structured inputs.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🔴 **P0** | User registration and authentication (email/phone + OTP/MFA) | ✅ |
| 🔴 **P0** | Request creation workflow (category, description, location, budget, timeline) | ✅ |
| 🔴 **P0** | Document upload (BOQs, sketches, PDFs, images, WhatsApp exports) | ✅ |
| 🔴 **P0** | Draft-save and submit capability | ✅ |
| 🔴 **P0** | Request status tracking (submitted → under review → sourcing → ...) | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Users can register/authenticate securely; requests persist and are visible to ops.
- 📊 **Metrics:** Time to create request < 5 mins; > 95% successful submissions; > 60% user conversion.

---

### Phase 2: Authentication & User Management
> **Objective:** Secure user authentication with multi-factor authentication, account management, and role-based access.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🔴 **P0** | Registration (email/phone + OTP verification) | ✅ |
| 🔴 **P0** | Login/logout with session management | ✅ |
| 🔴 **P0** | Password reset and account recovery | ✅ |
| 🔴 **P0** | Multi-factor authentication (SMS-based OTP) | ✅ |
| 🔴 **P0** | Profile management (details, preferences, notifications) | ✅ |
| 🔴 **P0** | Role assignment (Buyer, Vendor, Admin, Agent) | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Secure auth standards met; MFA toggleable; user roles strictly respected.
- 📊 **Metrics:** > 90% successful registration; > 95% login rate; > 40% high-value users enable MFA.

---

### Phase 3: Buyer PWA Experience
> **Objective:** Responsive PWA for buyers to manage requests, view quotes, approve orders, and track fulfillment.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🔴 **P0** | Request submission and management dashboard | ✅ |
| 🔴 **P0** | Quote viewing and approval workflow | ✅ |
| 🔴 **P0** | Order tracking (payment, fulfillment, delivery) | ✅ |
| 🔴 **P0** | Notification center and alerts | ✅ |
| 🔴 **P0** | Document center (BOQs, invoices, warranties) | ✅ |
| 🔴 **P0** | Support and feedback channels | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** PWA works offline on 80% of devices; critical workflows function without degradation.
- 📊 **Metrics:** > 70% PWA adoption; > 3 mins avg session; > 20% offline functionality usage.

---

### Phase 4: Admin Command Center
> **Objective:** Comprehensive admin tools to manage requests, vendors, quotes, orders, and platform operations.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🔴 **P0** | Request management dashboard (review, assign, escalate) | ✅ |
| 🔴 **P0** | Vendor onboarding and approval workflow | ✅ |
| 🔴 **P0** | Quote curation and approval | ✅ |
| 🔴 **P0** | Order tracking and fulfillment oversight | ✅ |
| 🔴 **P0** | Dispute management and resolution | ✅ |
| 🔴 **P0** | Financial reconciliation and escrow management | ✅ |
| 🔴 **P0** | Reporting and analytics (GMV, orders, disputes, vendor performance) | ✅ |
| 🔴 **P0** | Bulk operations and CSV export | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Admins manage 100+ concurrent requests; quote-to-approval < 24h; dispute resolution < 72h.
- 📊 **Metrics:** Admin review < 5 mins; > 90% processed within SLA; Vendor approval < 48 hours.

---

### Phase 5: Vendor Module
> **Objective:** Dedicated vendor portal for quote management, order fulfillment, and performance tracking.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🔴 **P0** | Vendor registration and verification | ✅ |
| 🔴 **P0** | Quote creation and management (per assigned requests) | ✅ |
| 🔴 **P0** | Line-item pricing and specification | ✅ |
| 🔴 **P0** | Quote submission and revision workflow | ✅ |
| 🔴 **P0** | Order fulfillment tracking | ✅ |
| 🔴 **P0** | Performance dashboard (conversion rates, ratings, payment history) | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Vendors can verify details, create/submit structured quotes, and track performance.
- 📊 **Metrics:** Quote response rate > 70%; quote-to-order conversion > 40%; vendor retention > 80%.

---

### Phase 6: Quotes & Orders
> **Objective:** Structured quote management and order fulfillment workflows with escrow integration.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🔴 **P0** | Quote creation from requests (vendor side) | ✅ |
| 🔴 **P0** | Quote comparison and selection (buyer side) | ✅ |
| 🔴 **P0** | Order confirmation and payment processing | ✅ |
| 🔴 **P0** | Escrow hold and release mechanisms | ✅ |
| 🔴 **P0** | Delivery tracking and acceptance | ✅ |
| 🔴 **P0** | Invoice generation and payment reconciliation | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Quotes are comparable apples-to-apples; escrow mechanisms protect both parties.
- 📊 **Metrics:** Quote comparison completion > 85%; On-time delivery > 90%; Payment success > 98%.

---

### Phase 7: Bundles & Catalogs
> **Objective:** Pre-configured procurement bundles for common use cases (church AV, solar kits, office fit-outs).

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟠 **P1** | Bundle creation tools for ops team | ✅ |
| 🟠 **P1** | Category-specific bundle templates & customization | ✅ |
| 🟠 **P1** | Price range and specification standards | ✅ |
| 🟠 **P1** | Vendor assignment for bundle fulfillment | ✅ |
| 🟠 **P1** | Marketing and promotion tools for bundles | ✅ |
| 🟠 **P1** | Buyer browsing and selection interface | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Bundles reduce procurement time by 50%; Bundle satisfaction rate > 90%.
- 📊 **Metrics:** Time to bundle selection < 2 minutes; Modification rate < 20%; Repeat purchases > 40%.

---

### Phase 8: Logistics & Fulfillment
> **Objective:** Integrated logistics management for order delivery, tracking, and acceptance.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟠 **P1** | Delivery scheduling, routing, and 3PL integration | ✅ |
| 🟠 **P1** | Real-time shipment tracking & timeline history | ✅ |
| 🟠 **P1** | Digital proof of delivery (photos, signatures) | ✅ |
| 🟠 **P1** | Exception handling (delays, damages, shortages) | ✅ |
| 🟠 **P1** | Return and exchange management | ✅ |
| 🟠 **P1** | Shipment status management & role-based tracking | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Verifiable delivery tracking on all orders; exceptions flagged systematically.
- 📊 **Metrics:** On-time delivery > 90%; Exception rate < 5%; Satisfaction score > 4.0/5.0.

---

### Phase 9: Finance & Escrow
> **Objective:** Advanced financial tools for escrow management, payment splitting, and financing options.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟠 **P1** | Multi-party escrow accounts & milestone releases | ✅ |
| 🟠 **P1** | Financing application and approval | ✅ |
| 🟠 **P1** | Insurance integration for high-value orders | ✅ |
| 🟠 **P1** | Automated reconciliation, reporting, and balance tracking | ✅ |
| 🟠 **P1** | Chargeback and refund processing capabilities | ✅ |
| 🟠 **P1** | Payment splitting functionality | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Financial transactions are secure/compliant; escrow releases strictly follow conditions.
- 📊 **Metrics:** Transaction success > 99%; Time to release < 2 hours; Financial dispute rate < 2%.

---

### Phase 10: Dispute Resolution
> **Objective:** Structured process for handling disputes between buyers, vendors, and Amana.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟡 **P2** | Dispute initiation, severity classification, and documentation | ✅ |
| 🟡 **P2** | Evidence submission and review | ✅ |
| 🟡 **P2** | Mediation, escalation, and resolution workflows | ✅ |
| 🟡 **P2** | Legal and compliance integration | ✅ |
| 🟡 **P2** | Dispute status tracking (open → investigation → resolved → closed) | ✅ |
| 🟡 **P2** | Dispute analytics, reporting, and prevention insights | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Disputes resolved within SLA timelines; outcomes are fair and consistent.
- 📊 **Metrics:** Resolution time < 7 days; Satisfaction with resolution > 80%; Recurring disputes < 10%.

---

### Phase 11: Reporting & Analytics
> **Objective:** Comprehensive business intelligence for internal teams and key customers.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟡 **P2** | Customizable dashboards with key metrics for different roles | ✅ |
| 🟡 **P2** | Advanced filtering, drill-down, and date ranges | ✅ |
| 🟡 **P2** | Scheduled report generation and distribution | ✅ |
| 🟡 **P2** | Benchmarking, predictive analytics, and market insights | ✅ |
| 🟡 **P2** | Request, order, revenue, and dispute trend reporting | ✅ |
| 🟡 **P2** | API access for key enterprise customers | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** All key business metrics are visible/actionable; reports distribute reliably.
- 📊 **Metrics:** Report accuracy > 99%; Delivery success > 98%; User engagement > 50%.

---

### Phase 12: Agent-Assisted Flows
> **Objective:** Tools for field agents to assist buyers with request creation and order tracking.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟡 **P2** | Agent-specific application, registration, and profile management | ✅ |
| 🟡 **P2** | Offline request capture and sync | ✅ |
| 🟡 **P2** | Cash collection and payment verification | ✅ |
| 🟡 **P2** | Authorization, RBAC, and audit logging for all activities | ✅ |
| 🟡 **P2** | Commission tracking, payouts, and performance management | ✅ |
| 🟡 **P2** | Customer handoff and relationship continuity | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Agents can operate offline and sync; cash securely logged; strict audit logging active.
- 📊 **Metrics:** Agent-generated conversion > 70%; Agent retention > 85%; Efficiency > 10 requests/day.

---

### Phase 13: Advanced Vendor Management
> **Objective:** Sophisticated vendor onboarding, evaluation, and management tools.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟡 **P2** | Automated vendor onboarding and compliance tracking | ✅ |
| 🟡 **P2** | Continuous performance evaluation and tier management | ✅ |
| 🟡 **P2** | Advanced vendor metrics, analytics, and top vendor rankings | ✅ |
| 🟡 **P2** | Smart vendor recommendation system | ✅ |
| 🟡 **P2** | Performance incentive programs | ✅ |
| 🟡 **P2** | Vendor communication and collaboration tools | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Consistent performance measurement; underperformers managed; intelligent recommendations.
- 📊 **Metrics:** Onboarding time < 24 hours; Rating coverage 100%; Intervention improvement > 60%.

---

### Phase 14: Integration APIs
> **Objective:** Public APIs for third-party integrations with ERP, accounting, and supply chain systems.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟢 **P3** | RESTful APIs with OAuth 2.0, API keys, and Sandbox testing | ✅ |
| 🟢 **P3** | Webhooks processing, signature validation, and event notifications | ✅ |
| 🟢 **P3** | Payment gateway integrations (Paystack, Flutterwave) | ✅ |
| 🟢 **P3** | WhatsApp Business, SMS, and Shipping provider integrations | ✅ |
| 🟢 **P3** | Rate limiting and usage analytics | ✅ |
| 🟢 **P3** | SDKs for popular development platforms | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Security standards met; webhooks correctly validated; external integrations function reliably.
- 📊 **Metrics:** API response time < 500ms; API uptime > 99.5%; Developer satisfaction > 4.0/5.0.

---

### Phase 15: UnityFund Capital Layer
> **Objective:** Integration with diaspora capital platform for funding community projects.

**📋 Features**
| Priority | Feature | Status |
|----------|---------|--------|
| 🟢 **P3** | Funding pool creation, capital request approval, and management | ✅ |
| 🟢 **P3** | Investment tracking, balance monitoring, and risk assessment | ✅ |
| 🟢 **P3** | Project milestone-based fund allocation and disbursement | ✅ |
| 🟢 **P3** | Capital layer funding directly routing to procurement orders | ✅ |
| 🟢 **P3** | Investment return calculations and investor payout processing | ✅ |
| 🟢 **P3** | Investor reporting and strict compliance with capital regulations | ✅ |

**🎯 Acceptance Criteria & Metrics**
- ✅ **Criteria:** Strict capital compliance; funding aligns to milestones; accurate investor reporting.
- 📊 **Metrics:** Deployment success > 90%; Project completion > 85%; Investor return rate > 80%.

---

## 3. Prioritization Rationale

Prioritization follows the formula: **Priority = (Impact × Reach) / Effort**

| Symbol | Priority | Description |
|---|---|---|
| 🔴 | **P0 (Critical)** | Core functionality without which the business model fails |
| 🟠 | **P1 (Important)** | Significant value-add that improves UX and business metrics |
| 🟡 | **P2 (Valuable)** | Good-to-have features that provide incremental value |
| 🟢 | **P3 (Nice to Have)** | Low priority features with limited business impact |

**Strategy:** Early phases focus on establishing the core procurement marketplace loop (request → quote → order → fulfillment). Later phases enhance operational efficiency, financial flows, and advanced features.

---

## 4. Success Metrics & KPIs

**📈 Overall Business Metrics**
| Type | Metric |
|---|---|
| ✅ | Monthly Gross Merchandise Value (GMV) |
| ✅ | Number of active buyers and vendors |
| ✅ | Repeat purchase rate |
| ✅ | Average order value (AOV) |
| ✅ | Customer acquisition cost (CAC) vs lifetime value (LTV) |

**⚙️ Operational Metrics**
| Type | Metric |
|---|---|
| ✅ | Request-to-fulfillment cycle time |
| ✅ | Quote response rate and conversion |
| ✅ | On-time delivery rate |
| ✅ | Dispute rate and resolution time |
| ✅ | Platform uptime and performance |

**⭐ Quality Metrics**
| Type | Metric |
|---|---|
| ✅ | Customer satisfaction (CSAT/NPS) |
| ✅ | Vendor satisfaction and retention |
| ✅ | Quality ratings for delivered orders |
| ✅ | Escrow and payment security incidents |
| ✅ | User-reported bugs and issues |

> *These metrics are reviewed weekly by the product team and monthly by leadership.*

---

## 5. Dependencies & Assumptions

**🔧 Technical Dependencies**
- 🌐 Stable internet connectivity in target areas
- 📱 Availability of modern browsers and smartphones
- 💳 Third-party payment gateway reliability
- ✉️ SMS/MFA service availability and reach

**🏢 Business Dependencies**
- 📦 Sufficient vendor base in target categories
- 🤝 Willingness of buyers to transact digitally
- ⚖️ Regulatory approval for escrow and payment processing
- 👥 Effective customer support and operations team

**🛡️ Risk Mitigation**
| Strategy | Action |
|---|---|
| 🔄 | Phased rollout to minimize platform risk |
| 🧪 | Robust testing and staging environments |
| 🚨 | Clear escalation procedures for critical issues |
| 🔒 | Regular security audits and penetration testing |