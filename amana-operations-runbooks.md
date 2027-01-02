# Amana Nigeria – Operations & Runbooks

**Version:** 1.0  
**Date:** December 2025  
**Owner:** Operations Lead  
**Audience:** Operations, Support, Vendor Management, Finance

---

## 1. Purpose

This document defines **standard operating procedures (SOPs)** and **runbooks** for day‑to‑day operations of the Amana platform, including request handling, sourcing, fulfilment, dispute resolution, and agent operations.

---

## 2. Roles & Responsibilities

- **Ops Lead:** overall responsibility for operational performance and process improvement.
- **Sourcing Specialist:** handles request normalisation, vendor matching, and quote curation.
- **Vendor Manager:** owns vendor onboarding, vetting, and performance management.
- **Support Agent (L1):** handles buyer and vendor enquiries, basic issues.
- **Technical Support (L2):** handles system issues, escalations from L1.
- **Finance Ops:** manages reconciliations, payouts, and refunds.
- **Agents (Field):** register requests, collect payments, and act as local touchpoints.

---

## 3. Standard Operating Procedures

### 3.1 Request Intake & Triage

**Objective:** ensure all new requests are acknowledged, categorised, and assigned promptly.

**Steps:**
1. **New Request Notification**  
   - System sends notification to Ops queue when a new request is submitted.

2. **Initial Review (within 4 business hours):**
   - Check category and completeness of key fields (location, budget, attachments).  
   - Tag request by persona (Contractor, Church, SME, Other).  
   - Assign to a Sourcing Specialist.

3. **Normalisation Checklist:**
   - Confirm units and quantities.  
   - Identify missing details; contact buyer via in‑app message or call if needed.  
   - For bundles, check if a standard template can be used with minor tweaks.

4. **Status Update:**
   - Move request from `Submitted` → `Under Review` → `Sourcing` as appropriate.

### 3.2 Sourcing & Quote Creation

**Objective:** obtain competitive, reliable quotes for each request.

**Steps:**
1. **Vendor Selection:**
   - Use the Vendor Management module to find 2–5 vetted vendors for the category and location.  
   - Consider vendor tier (prefer Gold/Silver for critical projects).

2. **RFQ Dispatch:**
   - Send standardised RFQ template with deadline and requested terms.  
   - Track RFQ responses in the Admin tool.

3. **Quote Evaluation:**
   - Compare price, delivery window, payment terms, past performance.  
   - Identify outliers and clarify if needed.

4. **Buyer‑Facing Quote:**
   - Prepare curated quote(s) with clear line items and notes.  
   - Include relevant trust cues (e.g., “Vendor is Gold tier, 98% on‑time delivery”).

5. **Follow‑Up:**
   - If no response from vendors within SLA, escalate to Vendor Manager or expand vendor pool.

### 3.3 Order Fulfilment & Logistics Coordination

**Objective:** ensure goods and services are delivered as promised.

**Steps:**
1. **Post‑Approval:**
   - Once buyer approves quote and payment is confirmed, convert to order.  
   - Notify relevant vendor(s) with PO and delivery instructions.

2. **Logistics Planning:**
   - Confirm who is responsible for logistics (vendor or Amana).  
   - If Amana‑managed, book carrier and share ETA.

3. **In‑Transit Monitoring:**
   - Track shipment status.  
   - Communicate delays proactively to buyer.

4. **Delivery Verification:**
   - Request photos, signed delivery notes, and/or short videos.  
   - For high‑value project bundles (e.g., AV, solar), consider on‑site check by Agent or third‑party.

5. **Status Updates:**
   - Update order status: `Pending Pickup` → `In Transit` → `Delivered`.

### 3.4 Settlement & Reconciliation

**Objective:** pay vendors accurately and on time while maintaining financial control.

**Steps:**
1. **Pre‑Settlement Checks:**
   - Verify that required documentation is in place (delivery evidence, invoices).  
   - Confirm there are no open disputes.

2. **Payout Initiation:**
   - Finance Ops triggers payout via integrated payment system or bank transfer.  
   - Record transaction IDs and link to Payment records.

3. **Reconciliation:**
   - Daily/weekly reconciliation of escrow balances vs orders and payouts.  
   - Resolve discrepancies and log issues.

4. **Reporting:**
   - Generate regular vendor payout reports and buyer invoice reports.

### 3.5 Dispute Management

**Objective:** handle disputes fairly, quickly, and transparently.

**Dispute Types:**
- Non‑delivery or partial delivery.  
- Quality issues or damaged goods.  
- Wrong items or quantities.

**Steps:**
1. **Dispute Intake:**
   - Buyer or vendor chooses “Report a problem” on the order, or contacts Support.  
   - The order and the vendor's payout wait from that moment.  
   - Capture reason, description, and supporting evidence.

2. **Classification:**
   - Classify severity (minor, major, critical).  
   - Tag responsible party (vendor, logistics, unclear).

3. **Investigation:**
   - Contact vendor and, if needed, logistics provider.  
   - Review documentation and photos/videos.

4. **Resolution Options:**
   - Replacement or re‑delivery.  
   - Partial refund.  
   - Full refund and vendor penalty.  
   - No fault found.  
   - An Admin settles the dispute on its page. Finance then makes any refund.  
   - Vendor suspension for repeated issues.

5. **Communication:**
   - Provide clear updates to buyer and vendor throughout.  
   - Record final resolution in system.

6. **Post‑Mortem:**
   - For critical disputes, run a brief post‑mortem to identify process or vendor issues.

### 3.6 Vendor Onboarding & Management

**Onboarding Steps:**
1. Vendor submits application, CAC certificate and the contact person's ID.  
2. Vendor Manager reviews documentation and may request additional information.  
3. Confirm the CAC number, tax number, a phone call to the contact person and two references. The app refuses approval until all four are ticked.  
4. Assign initial tier (e.g., Bronze) and limited order volume.  
5. Monitor vendor for 3–5 orders before upgrading tier.

**Ongoing Management:**
- Quarterly review of vendor performance metrics.  
- Spot checks of documentation and quality.  
- Clear process for suspension and re‑instatement.

### 3.7 Agent Operations

**Recruitment & Vetting:**
- Recruit agents via trusted local organisations (churches, associations).  
- Vet identity and references.

**Training:**
- Provide simple training on using the Agent app, receipts, and reconciliation.  
- Emphasise integrity and process.

**Daily Workflow:**
- Morning: sync app, review projects.  
- Day: register requests, collect payments, issue receipts.  
- Evening: reconcile cash collected vs deposits.

**Monitoring:**
- Track agent KPIs: volume, error rates, unresolved discrepancies.

---

## 4. Support & Incident Response

### 4.1 Support Tiers

- **Level 1 (L1):** front‑line support via phone, WhatsApp, and in‑app chat. Handles FAQs, basic requests, and status checks.
- **Level 2 (L2):** technical support and complex operational issues.
- **Level 3 (L3):** engineering on‑call for production incidents.

### 4.2 Incident Handling

**Steps:**
1. Detection: via monitoring alerts or support tickets.
2. Classification: assign severity (P1–P3).  
3. Assignment: designate incident commander.  
4. Mitigation: apply fixes, workarounds, or manual processes.  
5. Communication: keep internal and external stakeholders informed.  
6. Post‑mortem: document cause, impact, and actions.

---

## 5. KPIs & Operational Reporting

- Request to quote time (per category and persona).
- Quote acceptance rate.
- On‑time delivery rate.
- Dispute rate and average resolution time.
- Vendor performance distributions.  
- Agent reconciliation compliance.

Ops should review metrics weekly and monthly, and propose changes to process, tooling, or vendor pools.

---

## 6. Continuous Improvement

- Maintain a living **Ops Playbook** updated with new learnings.
- Capture “what went wrong / what went right” from major projects and disputes.
- Collaborate with Product and Engineering to prioritise tooling that reduces manual pain.

This Operations & Runbooks document complements the **BRD**, **PRD**, **Technical Architecture**, and **QA Strategy**, forming the operating backbone of the Amana platform.
