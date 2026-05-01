# Amana Nigeria – Product Requirements Document (PRD)

**Version:** 1.0  
**Date:** December 2025  
**Owner:** Product Lead  
**Audience:** Product, Engineering, Design, Operations

---

## 1. Product Overview

### 1.1 Vision

Amana is the **trusted, documentation‑first procurement layer** for Nigerian and African businesses. It enables contractors, SMEs, churches, schools, and institutions to buy complex goods and services with confidence, while providing vetted vendors with predictable, financed demand.

Over time, Amana becomes the **execution engine** for capital products such as UnityFund (diaspora and community funding), handling sourcing, fulfilment, and verification for funded projects.

### 1.2 Goals (Next 6–9 Months – MVP)

- Deliver a functional **PWA** for buyers to create and track requests and orders.
- Launch an **Admin Command Center** for sourcing, vendor management, and operations.
- Establish a **Vendor Registry** with vetted vendors and performance metrics.
- Integrate **escrow & payments** for secure collection and settlement.
- Provide **basic reporting** for internal stakeholders.
- Prove high buyer satisfaction (NPS ≥ 50) and ≥ 40% repeat purchase rate among active buyers.

---

## 2. Personas & Use Cases

### 2.1 Primary Personas

1. **Contractor / Site Manager (Lagos)**  
   - Needs: cement, steel, timber, and labour delivered to site on time.  
   - Pain: fake materials, unreliable delivery, price instability, weak documentation for project owners.

2. **Church / Mosque Administrator**  
   - Needs: sound, AV, streaming, seating, power solutions.  
   - Pain: choosing the right equipment mix, coordinating vendors, managing installation and aftercare.

3. **SME Owner (Retail / Office / Clinic / School)**  
   - Needs: equipment, furniture, recurring stock, CCTV, networking.  
   - Pain: fragmented vendors, opaque pricing, no single point of accountability.

4. **Verified Vendor (Distributor / Installer / Logistics Provider)**  
   - Needs: predictable demand, timely payment, lower fraud risk.  
   - Pain: buyer defaults, manual paperwork, poor forecasting.

5. **Amana Admin / Operations**  
   - Needs: visibility into all requests, tools to normalise, source, quote, orchestrate fulfilment, and handle disputes.

6. **Agent (Offline Anchor)**  
   - Needs: simple interface to register buyers/projects, collect cash, and issue receipts.  
   - Pain: complex UIs, reconciliation headaches.

### 2.2 Key Use Cases (MVP)

- Contractor creates request for building materials and receives curated quotes.
- Church requests a **Standard AV + Streaming Bundle** and gets a single turnkey quote (equipment + installation). 
- SME requests a **Retail Fit‑Out Pack** (POS + CCTV + furniture). 
- Admin normalises messy PDF/WhatsApp BOQ into structured items and runs sourcing workflow.
- Vendor receives purchase orders via Amana and updates fulfilment status.
- Finance team reconciles escrow payments and vendor settlements.
- Agent registers a new buyer request offline and collects cash for a deposit.

---

## 3. Functional Requirements

### 3.1 Authentication & Authorization

- Phone + email‑based sign‑up and login for buyers and agents.
- Role‑based access control with roles: Buyer, Vendor, Agent, Admin, Finance.
- MFA optional for buyers and vendors; mandatory for Admin and Finance.
- Password reset and account recovery flows.

### 3.2 Buyer Request Intake

**Features:**
- Structured request form with:
  - Category & sub‑category (e.g., Construction → Cement; AV → Church Bundle Basic/Standard/Pro).
  - Delivery address and LGA (map pin where possible).
  - Budget range and urgency.
  - Attachments (PDF, image, spreadsheet, WhatsApp export).
- Draft saving and inline validation.
- Offline‑aware PWA: ability to fill forms offline and sync when back online.
- Status display: Draft, Submitted, Under Review, Quoted, Approved, Fulfilment, Delivered, Closed, Disputed.

### 3.3 Bundle Catalogue

**Goals:** make complex procurement easier and faster by offering productized bundles.

**Requirements:**
- Admin‑defined **bundle templates** with:
  - Name, description, category (e.g., Church AV Basic, Solar Clinic Pack, Retail Fit‑Out).  
  - Component list (items, indicative quantities).  
  - Target price range or pricing rules per region.  
  - Optional installation and maintenance add‑ons.
- Buyers can:
  - Browse curated bundles.  
  - Select bundles and adjust key parameters (capacity, quantity, delivery date).  
  - Add notes or attach additional documents.
- Admins can map bundles to specific vendor pools and regions.

### 3.4 Admin Command Center

**Core Capabilities:**
- View all incoming requests with filters by status, category, persona, region.
- Request normalisation workspace:
  - View attachments and extracted data side‑by‑side.  
  - Edit and confirm key fields (items, quantities, specs).  
  - Apply a normalisation checklist per category.
- Sourcing workflow:
  - Search and select vetted vendors by category and region.  
  - Send RFQs to vendors with deadlines.  
  - Receive quotes in a standardised format.  
  - Compare quotes (price, lead time, terms) and select one or more for the buyer.
- Quote curation:
  - Edit and annotate quotes (e.g., mark recommended).  
  - Combine items from multiple vendors where needed.  
  - Generate buyer‑facing quote view.
- Order management:
  - Convert approved quotes to orders.  
  - Track fulfilment status and logistics.  
  - Trigger settlement milestones.
- Dispute handling tools:
  - Mark items under dispute.  
  - Log evidence (photos, notes).  
  - Record resolutions.

### 3.5 Vendor Management Module

- Vendor profile fields:
  - Legal entity details (CAC, TIN, key contacts).  
  - Categories served, service areas, capabilities (e.g., installation, logistics).  
  - Uploaded documents (licenses, certifications, insurance).  
  - Bank details (for payouts).
- Vetting workflow:
  - Vetting checklist with required documents and background checks.  
  - Status: Applied, Under Review, Approved, Suspended, Deactivated.
- Performance metrics:
  - On‑time delivery %, defect / return rate, dispute involvement, volume.  
  - Vendor tiering (Bronze/Silver/Gold) based on performance thresholds.

### 3.6 Quotes & Orders

- One request can generate one or multiple quotes.
- Quote structure:
  - Header: vendor(s), validity period, delivery window, payment terms.  
  - Line items: description, quantity, unit price, total, notes.  
  - Taxes and fees where applicable.
- Buyer actions:
  - Approve one quote (or one combination for multi‑vendor fulfilment).  
  - Reject with reasons.  
  - Request changes.
- Upon approval:
  - Quote converts to an order and payment is initiated.  
  - Escrow wallet is created or topped up.

### 3.7 Escrow & Payments

- Supported payment channels:
  - Card, bank transfer, local payment gateway APIs, optionally mobile money.
- Payment flow:
  - Buyer sees a payment summary (items, fees, taxes, escrow amount).  
  - Buyer completes payment; gateway returns status.  
  - Escrow status: Pending, Paid, Partially Paid, Refunded, Settled.
- Admin tools:
  - View transaction logs.  
  - Manually trigger refunds or partial refunds (with permission checks).  
  - Configure fees and commissions per category or per client.

### 3.8 Logistics & Fulfilment

- Shipment representation:
  - Pickup location (vendor or warehouse).  
  - Delivery location (buyer site).  
  - Carrier/driver identifier.  
  - ETA and delivery window.
- Status states:
  - Pending Pickup, In Transit, Delivered, Failed, Rescheduled.
- Integration‑ready design:
  - Internal simple logistics management for MVP.  
  - APIs/hooks for external logistics partners in later phases.

### 3.9 Verification & Documentation

- Buyers and Admins can upload:
  - Delivery photos, signed delivery notes, site videos.  
  - Invoices and receipts from vendors.
- Admin verification actions:
  - Approve delivery for payment release.  
  - Flag issues and open disputes.
- Long‑term storage of:
  - Request, quote, and order history.  
  - All attachments and activity logs (who did what, when).

### 3.10 Notifications & Communications

- Notification events:
  - New quote available.  
  - Payment received.  
  - Order dispatched.  
  - Delivery attempted / completed.  
  - Dispute opened / updated / resolved.
- Channels:
  - In‑app notifications.  
  - Email.  
  - SMS for critical events (payment, dispatch, delivery, disputes).
- In‑app messaging (MVP):
  - Buyer ↔ Amana Admin channel per order.  
  - No direct Buyer ↔ Vendor messaging for MVP.

### 3.11 Reporting & Analytics (MVP)

- Admin dashboards showing:
  - GMV by period and category.  
  - Orders by status.  
  - Top buyers and vendors.  
  - Dispute counts and breakdown by reason.
- Export capabilities (CSV) for finance and operations.

### 3.12 Agent Mode

- Agent‑specific interface:
  - Simple home screen: “New Request,” “Collect Payment,” “View Projects.”  
  - Ability to search or register buyer profiles.  
  - Ability to record cash payments and trigger SMS receipt.
- Constraints:
  - Per‑agent transaction limits.  
  - Reconciliation status (cash collected vs deposited).  
  - Performance score.

---

## 4. Non‑Functional Requirements (Product View)

- Simple, mobile‑first PWA with fast perceived performance on low‑end devices.
- Clear trust cues on every critical page (escrow badge, vetted vendor badges, support contact).
- Accessibility: support for basic screen sizes, high contrast options where possible.
- Localisation‑ready copy (starting with English, but written so that translation is easy).

---

## 5. Constraints & Assumptions

- MVP launches in one primary city (Lagos) with limited surrounding LGAs.
- Limited initial categories (construction, AV bundles, solar/power, retail/office fit‑outs).
- A small internal Ops team will handle request normalisation and sourcing manually at first, with increasing use of internal tools over time.
- UnityFund or other diaspora/capital integrations are **future phases**; only basic project wallet concepts may be introduced in MVP if needed.

---

## 6. Acceptance Criteria (Examples)

- Buyers can create a request, receive at least one curated quote, approve it, pay, and receive goods — end to end — without manual intervention beyond Admin sourcing.
- Admins can manage requests, vendors, quotes, and orders in a single internal tool.
- Vendors can receive and fulfil orders without needing direct contact with buyers.
- Finance can reconcile all transactions between buyers, escrow accounts, and vendor payouts using system data.
- Average time from request to first quote for standard categories is within a defined SLA (e.g., ≤ 24 business hours for standard bundles).

---

## 7. Future Enhancements (Beyond MVP)

- Self‑service vendor onboarding and document upload with automated checks.
- Advanced analytics for price benchmarking and vendor scoring.
- Deeper integration with external logistics partners (real‑time tracking, proof of delivery).
- Native mobile apps where justified by usage.
- Integration with UnityFund or similar diaspora capital products for pre‑funded projects.

This PRD should be read alongside the **BRD**, **Design/UX specs**, **Technical Architecture document**, and **QA/DevOps plans** to form a complete delivery blueprint for the Amana MVP and subsequent phases.
