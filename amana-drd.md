# Amana Nigeria – Design & UX Requirements Document (DRD)

**Version:** 1.1  
**Date:** January 2026  
**Owner:** Product Design Lead  
**Audience:** Design, Product, Frontend Engineering

---

## 1. Design Principles

1. **Trust‑First**  
   Every critical screen should answer: *“Why should I trust this?”* via clear information, badges, and transparent status.

2. **Documentation‑First**  
   Uploading, viewing, and understanding documents (BOQs, images, invoices) must feel easy and central, not bolted on.

3. **Low‑Friction but Serious**  
   Simple flows and minimal cognitive load, while still communicating that this is a serious, high‑value platform.

4. **Mobile‑First**  
   Designed primarily for mid/low‑end Android screens and intermittent connectivity.

5. **Clarity Over Cleverness**  
   Labels, messages, and flows should be explicit, using plain English and minimal jargon.

---

## 2. Key Journeys & UX Flows

### 2.1 Buyer – New Request Flow (PWA)

**Steps:**
1. Home screen: high‑level explanation, “Create Request” CTA, and trust cues (escrow, vetted vendors). 
2. Request category selection: tiles for Construction, AV & Sound, Solar & Power, Retail/Office Fit‑outs, “Other.”
3. Form stepper:
   - Step 1: Project basics (name, category, short description).  
   - Step 2: Location (address, LGA, map pin).  
   - Step 3: Budget & timing (budget range sliders, urgency chips like “Flexible / Soon / Urgent”).  
   - Step 4: Files & details (upload PDFs, images, spreadsheets, WhatsApp exports).
4. Review screen: summary of inputs; option to edit previous sections.
5. Confirmation screen: request ID, expected response time, support contact.

**UX Requirements:**
- Progress indicator on multi‑step form.
- Inline validation and error hints (e.g., budget format, required fields).
- Clear messaging when offline: “You’re offline – we’ll send this request as soon as you reconnect.”

### 2.2 Buyer – Bundle Selection Flow

**Steps:**
1. From home or navigation, user selects “Bundles.”
2. Category cards (e.g., “Church AV Kits,” “Solar Packs,” “Retail Fit‑Outs”).
3. Within category, show 3 tiers (Basic, Standard, Pro) as cards with:
   - Headline (e.g., “Standard Streaming & Sound for 150–300 seats”).  
   - Key inclusions (3–5 bullets).  
   - Indicative price range and typical delivery time.
4. Detail page when a bundle is tapped:
   - Full list of components (collapsible).  
   - Optional add‑ons (installation, training, maintenance).  
   - Short FAQ: “What’s included / not included?”
5. “Request this Bundle” CTA → pre‑filled request form with bundle details attached.

**UX Requirements:**
- Visual differentiation between tiers (colour accents, icons, badges). 
- Simple iconography for power/seat capacity.

### 2.3 Admin – Request Normalisation Flow

**Steps:**
1. Admin dashboard: table of incoming requests with filters (status, category, LGA, created date).
2. When opening a request:
   - Left pane: buyer summary, high‑level request details, status.  
   - Middle pane: structured fields (items, quantities, budget).  
   - Right pane: attachments preview (PDF viewer, image gallery, notes).
3. Admin applies a category‑specific checklist:
   - Confirm units, specs, any missing information.  
   - Add internal notes or questions.
4. Admin marks request as “Normalised” → moves to sourcing stage.

**UX Requirements:**
- Multi‑pane layout for large screens (desktop). 
- Keyboard‑friendly forms and quick actions to speed up Ops work.

### 2.4 Vendor – Quote Management Flow

**Steps:**
1. Vendor logs into a dedicated web portal.
2. Sees vendor dashboard with quote statistics (total quotes, sent, approved, rejected) and recent quotes.
3. Can view all quotes with filtering by status (Draft, Sent, Approved, Rejected).
4. Can create new quotes for requests assigned to them:
   - Select request to quote on
   - Define total amount and validity period
   - Specify delivery windows and payment terms
   - Add detailed line items with descriptions, quantities, units, and prices
   - Include notes for the buyer
5. Can edit draft quotes before sending
6. Can send quotes to buyers for approval
7. Can cancel quotes if needed

**UX Requirements:**
- Clear distinction between **draft**, **sent**, and **completed** quotes.
- Intuitive line-item management with add/remove/update functionality.
- Clear status indicators showing quote lifecycle progress.

### 2.5 Agent – POS‑Style Flow

**Steps:**
1. Agent home screen: big buttons for “New Request,” “Collect Payment,” “View Projects.”
2. New Request: simplified forms with minimal typing (drop‑downs, preset options). 
3. Collect Payment: amount entry, project selection, payment method (cash/bank transfer), generate SMS receipt.
4. View Projects: list of local projects with status (funding/fulfilment).

**UX Requirements:**
- Large tap targets and high‑contrast design for outdoor use. 
- Minimal text, strong visual cues.

---

## 3. Navigation & IA (Information Architecture)

### 3.1 PWA – Main Sections

- Home (overview, CTA to create request, view bundles).
- Requests (list + details). 
- Bundles (curated categories and tiers). 
- Orders (after approval and payment). 
- Support (FAQ, contact options). 
- Profile & Settings.

### 3.2 Vendor Portal – Main Sections

- Dashboard (quote statistics, recent quotes).
- Quotes (list + details, filter by status).
- Requests (requests assigned to vendor).
- Profile & Settings.

### 3.3 Admin Command Center – Main Sections

- Dashboard (high-level metrics and alerts).
- Requests (with filters, bulk actions).
- Quotes & Orders. 
- Vendors. 
- Agents (later). 
- Reports.

---

## 4. Visual Language

### 4.1 Brand Tone

- **Serious but warm:** similar to a professional services firm, not a flashy e‑commerce site.
- **Keywords:** Trust, Clarity, Reliability, Care.

### 4.2 Colour Palette (Conceptual)

- Primary: deep, stable colour (e.g., dark teal/navy) signalling trust.
- Secondary: warm accent (e.g., amber) for CTAs and important highlights.
- Feedback colours: green (success), red (error), yellow (warning).

### 4.3 Typography

- Sans‑serif fonts optimised for legibility on small screens.
- Clear hierarchy: headings, sub-headings, body, captions.

### 4.4 Components

- Buttons: filled primary for main actions; outlined secondary for secondary actions.
- Cards: used for bundles, requests summaries, vendor profiles. 
- Badges: statuses (e.g., “Vetted Vendor,” “In Escrow,” “Disputed,” “Draft,” “Sent,” “Approved”).

---

## 5. Microcopy & Trust Cues

### 5.1 Examples

- On payment screen:  
  “Your payment is held in **secure escrow** and only released to vendors after delivery is verified.”

- On request confirmation:  
  “We’ve received your request. Our team will review and share curated quotes within **24 business hours**.”

- On bundle pages:  
  “All equipment sourced through **vetted vendors** with manufacturer warranty where available.”

- For vendor portal:  
  “Create quotes for buyer requests and track your conversion rates.”

### 5.2 Error & Empty States

- Empty requests:  
  “No requests yet. Start by creating your first request or exploring bundles.”

- Network issues:  
  “We’re having trouble connecting. Your changes are saved locally and will sync once you’re back online.”

- No quotes yet:  
  “You haven’t created any quotes yet. Start by reviewing your assigned requests.”

- Vendor empty state:  
  “No quotes yet. Check back for new requests assigned to you.”

---

## 6. Accessibility & Inclusivity

- Minimum tap target size for all interactive elements.
- Adequate colour contrast for text and primary buttons.
- Avoid using colour alone to convey meaning; pair with icons or labels.
- Support dynamic text sizes where possible.

---

## 7. Handover Assets

For each major flow, design deliverables should include:

- User flow diagrams (from entry to completion, including exceptions).
- Wireframes (low‑fidelity first, then hi‑fi screens).
- Component library in the design tool (buttons, inputs, cards, modals, status badges).
- Clickable prototypes for usability testing (Figma or similar).

This DRD should evolve alongside real user feedback from pilots and should always remain aligned with the **BRD**, **PRD**, and **Technical Architecture** documents.