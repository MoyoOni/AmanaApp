# Amana Nigeria – Product Development Backlog & Roadmap

**Version:** 2.0 (Checked against the code)  
**Date:** 2 January 2027  
**Owner:** Product Lead (Ilu)  
**Stakeholders:** Founders, Engineering, Design, Operations, Finance

---

## 1. Where we stand

Version 1.2 marked every feature complete. In January 2027 we compared the business documents, the code and the screens, and that is not the case. Of 91 features:

| Status | Features | Meaning |
|---|---|---|
| ✅ Works | 3 | Usable on screen today |
| 🔄 Partly | 62 | Some of it exists, but it cannot be relied on yet |
| ⬜ Not built | 26 | Nothing a user can use |

**What works:** sign-up, creating a request, including drafts and edits, a vendor creating a quote, a buyer approving it, the order and its pages, staff moving orders through their steps, delivery status with its history, and bundles. Reporting and settling problems, vendor applications and staff accounts are built and wait for a check.

**What stops the first real order:** the app is not hosted, the email and SMS accounts do not exist yet, and payment has not been tried with a real Paystack account.

**What is unsafe today:** the tasks in Milestone 1 that are not built yet. Finish these before any real user or money.

---

## 2. How to use this backlog

- Work from the top of section 4. Each task has an ID; use it in branch names, commits and pull requests.
- **Priority:** 🔴 P0 before any real user or money · 🟠 P1 needed for the MVP · 🟡 P2 soon after · 🟢 P3 later.
- **Size:** S small · M medium · L large; split an L before starting it.
- **Status:** ⬜ not started · 🔄 in progress · ✅ done · 🚫 blocked.
- **Done** means it works on screen for the right role, has tests, and someone other than the builder has checked it.
- Payments, escrow, disputes and vendor vetting need product sign-off before work starts.

**Open tasks:** 4 P0 · 2 P1 · 7 P2 · 1 P3

**Built, waiting for someone else to check:** 86

---

## 3. Decisions we need

The documents disagree or say nothing on these points. The recommendation is a starting point, not a decision.

| ID | Question | What we found | Recommendation | Who decides | Blocks |
|---|---|---|---|---|---|
| D-01 | **Do vendor quotes go straight to the buyer, or does Amana choose 1–3 first?** | BRD and PRD say Amana curates. DRD says vendors send to buyers. The code sends directly. | **Decided 2 Jan 2027:** Amana curates. DRD 2.4 still says vendors send to buyers and needs updating. | Product | AM-032 |
| D-02 | **Can vendors see all matching requests, or only ones assigned to them?** | BRD 4.4 says matching requests; DRD 2.4 says assigned ones. | **Decided 2 Jan 2027:** assigned only, for the MVP. BRD 4.4 still says matching requests and needs updating. | Product, Ops | AM-004, AM-030 |
| D-03 | **When does an order exist: at approval or after payment?** | PRD says at approval. The Runbook says after payment. | **Decided 2 Jan 2027:** at approval. Work starts only after payment: an unpaid order cannot be shipped or show progress. Runbook 3.3 still says after payment and needs updating. | Product, Finance | AM-020 |
| D-04 | **What are the fees, and who sees them?** | No document gives rates. The code used construction 3%, AV 7%, solar 5% + ₦25,000 and other 5%. | **Decided 2 Jan 2027, for now:** 5% for every category, with no fixed charge. It comes out of the vendor's payout, so the buyer pays the quoted price. | Finance | AM-020, AM-047, AM-052 |
| D-05 | **Do we confirm phone numbers at sign-up?** | The architecture says a code is sent; the PRD does not require it; the code does not. | Yes, once SMS works. | Product | AM-040, AM-044 |
| D-06 | **When is escrow released, and in how many parts?** | BRD says by milestones. No milestones are defined. | **Decided 2 Jan 2027:** one release after approved delivery: the order total minus 5%. Only Finance can release it, never the person who approved the delivery, and never on a disputed order. | Finance, Legal | AM-021 |
| D-07 | **Is UnityFund part of this release?** | BRD and PRD say later. Part of it is already live in the API. | Later. **Decided for now:** investing is switched off. When it returns is still open. | Founders, Legal | AM-006 |
| D-08 | **Are agents part of the first launch?** | BRD says early, in a few areas. Their API is unsafe and there are no screens. | After the first online orders work. **Decided for now:** cash collection is switched off. When agents launch is still open. | Founders, Ops | AM-005, AM-053 |
| D-09 | **What may Finance do that Admin may not, and the reverse?** | No document says. | **Decided 2 Jan 2027:** Finance makes refunds and payouts and confirms bank details. Admin does everything else, including disputes, vendor approval and staff accounts. Each can look at the other’s pages. | Product, Finance | AM-015 |
| D-10 | **Which admin app do we keep?** | There are two; only the one in `apps/web` works. | **Decided 2 Jan 2027:** keep `apps/web`. `apps/admin` is removed. | Engineering | ENG-06 |
| D-11 | **What are the dispute time limits?** | 72 hours, 7 days and 14 days all appear. | First reply in 4 hours, resolved in 7 days. | Ops | AM-035 |
| D-12 | **Which categories open first?** | The PRD limits the MVP to construction, AV, solar and fit-outs. The app offers all seven. | Hide the others until vendors are ready. Start with solar in Lagos only: orders are large, fakes are a real fear and serial numbers can be checked. | Founders, Ops | AM-030 |
| D-13 | **What should Amana look like?** | The DRD sets the tone (serious but warm), navy with an amber accent, and nothing more. There is no mock-up, logo or brand guide. | **Decided 2 Jan 2027:** "Printed sack": deep green, yellow for the main action, brick red for what needs the person, and large condensed marks. Rules are in `apps/web/DESIGN.md`. The app icon follows it; a full logo is still to come. | Founders, Design | UX-18, UX-23 to UX-26 |
| D-14 | **Do invited vendors see the buyer's files?** | The PRD gives files to buyers and staff. A BOQ helps a vendor price the work, but it can carry the buyer's name and phone number. | **Decided 2 Jan 2027:** staff choose which files to share with the invited vendors. | Product, Ops | AM-027 |
| D-15 | **Who may hold the buyer's money?** | The plan says Amana holds it in escrow. Public guides disagree on which licence allows this, and one says most payment licences do not. | Ask a lawyer before advertising "escrow". Look at a licensed partner bank first. | Founders, Legal | AM-020, BI-01 |
| D-16 | **Does VAT apply to the whole price or only to Amana's fee?** | The BRD makes Amana the Merchant of Record, so it may count as the seller of the full order. | Ask an accountant before the first real order. | Finance, Legal | AM-038, BI-12 |
| D-17 | **Is 5% enough?** | A ₦1,000,000 order earns ₦50,000, before transport problems, site visits, support and refunds. | Keep 5% for goods. Charge separately for inspection, installation and care plans. Review after 10 orders. | Founders, Finance | AM-052, BI-04 |
| D-18 | **Who pays when prices rise after a quote?** | Quotes have a last valid date, but no document covers a rise between approval and delivery. | The vendor holds the price until the quote's date. After payment, the price does not change. | Product, Ops | BI-01 |
| D-19 | **Which services send email and SMS?** | The plans only say "SendGrid-like" and "Twilio-like". Twilio charges about $0.39 for each SMS to Nigeria. | **Decided 2 Jan 2027:** Resend for email and Termii for SMS, on its Do Not Disturb route. Get the naira price from Termii in writing. Africa's Talking is the backup. | Founders | AM-040, AM-041 |
| D-20 | **How does a dispute end?** | The Runbook lists four ways to settle one, but not what happens to the order and the money. | **Decided 2 Jan 2027:** the order and payout wait. An Admin records the outcome: put right, part refund, full refund or no fault. The order then goes back to where it was, and Finance can pay the vendor what is left minus 5%. After a full refund the vendor gets nothing. | Founders | AM-035 |
| D-21 | **What if a staff member loses their phone?** | Staff need an authenticator app, and nobody could let them back in. | **Decided 2 Jan 2027:** another Admin checks who they are, gives a reason and resets it. The person is signed out everywhere and sets up a new one. Nobody can reset their own. | Founders | AM-063 |
| D-22 | **What must a vendor show before approval?** | The Runbook asks for "required documents" and does not name them. | **Decided 2 Jan 2027:** CAC certificate and the contact person’s ID, then checks of the CAC number, tax number, a phone call and references. Licences and insurance are optional. | Founders | AM-046 |

---

## 4. Work in order

### Suggested first batch

1. AM-001 Fix staff sign-in
2. UX-01 Restore button and badge styling
3. AM-002 and AM-003 Lock approved quotes and check amounts
4. AM-009 Remove access when an account is switched off
5. AM-006 and AM-005 Switch off investing and unsafe cash collection (D-07, D-08)
6. UX-02 and UX-03 Phone menus, and the right home page for each role
7. AM-025 and AM-023 Full quote details and the buyer Orders page

Then try a payment with a real Paystack test account (AM-020).

### Milestone 1: Make it safe

| ID | Priority | Size | Task | Why | Done when | Source | Status |
|---|---|---|---|---|---|---|---|
| AM-001 | 🔴 P0 | S | **Fix staff sign-in after two-factor setup** | The sign-in screen sends the code to `/auth/mfa/complete`, which does not exist (404). Admin and Finance staff can sign in once, then never again. | Staff can sign out and back in with a code. | PRD 3.1 | 🔄 Built, needs a check |
| AM-002 | 🔴 P0 | S | **Lock a quote once it is approved** | A vendor can change an approved quote (₦900,000 to ₦1 in our test) or re-send it, which sets it back to Sent. | Approved, rejected, expired and cancelled quotes cannot be edited, sent or moved back. | PRD 3.6 | 🔄 Built, needs a check |
| AM-003 | 🔴 P0 | S | **Check quote amounts on the server** | The API accepted a total of −₦100, and a total of ₦5 for items worth ₦500. | The server works out the total from the items and refuses zero or negative amounts. | PRD 3.6 | 🔄 Built, needs a check |
| AM-004 | 🔴 P0 | M | **Only approved, assigned vendors can quote** | A suspended vendor could quote, on a request never assigned to them, in a category they do not serve. | The API checks vendor status and assignment. Built: only approved, invited vendors can quote, and buyers cannot see or approve open quotes from suspended or deactivated vendors. | BRD 4.1, DRD 2.4 | 🔄 Built, needs a check |
| AM-005 | 🔴 P0 | M | **Make agent cash collection safe, or switch it off** | Collecting ₦50 marked a cancelled ₦900,000 order as Paid. The daily limit is ignored: ₦5m passed a ₦1,000 limit. | Limit enforced, part-payments tracked, order steps followed, history recorded. Switch the route off until then (D-08). | PRD 3.12 | 🔄 Switched off; safe version not built |
| AM-006 | 🔴 P0 | S | **Switch off UnityFund investing** | Any signed-in user can record an active investment with a promised return, without paying. The BRD and PRD place this after the MVP. | The investing route is unavailable until D-07 is decided. | BRD 6.2, PRD 5 | 🔄 Built, needs a check |
| AM-007 | 🔴 P0 | S | **Secure the payment start route** | Any signed-in user can start a payment for any order, and the browser chooses the amount. | Only the order's buyer can pay, and the server sets the amount. | PRD 3.7 | 🔄 Built, needs a check |
| AM-008 | 🔴 P0 | M | **Secure the payment confirmation route** | It requires a login, so Paystack cannot reach it. It also skips the signature check when no signature is sent. | Paystack can reach it, unsigned or wrongly signed messages are refused, and repeats are ignored. | PRD 3.7, Launch E19–E20 | 🔄 Built, needs a check |
| AM-009 | 🔴 P0 | S | **Remove access when an account is switched off** | A deactivated user can keep renewing their session. Suspending a vendor does not remove portal access. | Deactivated users are signed out at the next renewal; suspended vendors cannot act. | PRD 3.5 | 🔄 Built, needs a check |
| AM-010 | 🔴 P0 | M | **Check incoming data on every route** | Orders, disputes, deliveries, bundles, payments, agents and funding accept unchecked data. | Every route that accepts data refuses missing, wrong or unexpected fields. | Architecture 7.2 | 🔄 Built, needs a check |
| AM-011 | 🔴 P0 | S | **Require approval before production deploys** | Merging to `main` goes to staging, then production, with no approval step in the workflow. | A named person must approve each production deploy. Needs DevOps. | Launch E11 | ⬜ |
| AM-012 | 🟠 P1 | S | **Remove the "call any web address" admin route** | Staff accounts can make the server call any address, including internal ones. | Route removed. | Architecture 7.2 | 🔄 Built, needs a check |
| AM-013 | 🟠 P1 | M | **Step rules for request and quote statuses** | Staff can set any request or quote to any status, including Approved without creating an order. | Only valid next steps are offered and accepted, with history. | PRD 3.4 | 🔄 Built, needs a check |
| AM-014 | 🟠 P1 | M | **Keep buyers and vendors from swapping contact details** | Free-text fields can carry phone numbers and emails, which bypasses Amana. | Contact details in notes and descriptions are flagged or hidden. | BRD 6.3 | 🔄 Built, needs a check: hidden for the other side, visible to staff |
| AM-015 | 🟠 P1 | S | **Set exact permissions for Finance** | Finance can approve vendors and change orders, the same as Admin. The documents do not say if that is intended. | Approved rule (Jan 2027, D-09): Finance makes refunds and payouts and confirms bank details. Admin does everything else. Each can look at the other’s pages. | PRD 3.1 | 🔄 Built, needs a check |
| AM-016 | 🟠 P1 | M | **Update packages with known security problems** | The production audit showed 69 high advisories. Two are left: `zod` needs a move to version 4, and until then request size limits keep the risk low; `deepmerge-ts` is used only by the Prisma command-line tool on our own config. | No high advisories left without a written reason. | Launch E28 | 🔄 Built, needs a check |
| AM-017 | 🟠 P1 | S | **Keep sign-in redirects inside Amana** | A link to the sign-in page can carry any web address, and the user is sent there after signing in. | Only pages inside Amana are accepted. | Architecture 7.2 | 🔄 Built, needs a check |

### Milestone 2: One complete order, from request to payout

| ID | Priority | Size | Task | Why | Done when | Source | Status |
|---|---|---|---|---|---|---|---|
| AM-020 | 🔴 P0 | L | **Buyer payment** | There is no payment screen, and a successful Paystack payment does not move the order. | Buyer sees a summary and the escrow message, pays the quoted price, and the order becomes Paid. Before launch, also support Paystack's newer `Paystack-Signature` header. Paystack does not publish how it makes the new signature, so ask their support first. | PRD 3.6–3.7 | 🔄 Built, except Paystack's newer signature header |
| AM-021 | 🔴 P0 | L | **Escrow release and vendor payout** | Finance can prepare a payout, but nothing releases, sends or records it. | Finance releases after verified delivery; payment records and history are saved. | PRD 3.7, Runbook 3.4 | 🔄 Built, needs a check. Finance makes the bank transfer themselves and records its reference |
| AM-022 | 🔴 P0 | M | **Record refunds** | The refund route called the payment provider but never updated the payment or order. | Approved rules (Jan 2027): only Finance refunds, with a reason; full or partial, never more than the buyer paid; not after the vendor is paid; a full refund before delivery cancels the order; after a partial refund the vendor gets what is left minus 5%. Not tried with a real Paystack account (AM-020). A full refund after delivery makes the order Refunded once the buyer has the money. | PRD 3.7 | 🔄 Built, needs a check |
| AM-023 | 🔴 P0 | M | **Buyer Orders page** | After approving a quote, the buyer has nowhere to see the order. | List and detail with status, payment, delivery and next step. | DRD 3.1 | 🔄 Built, needs a check |
| AM-024 | 🔴 P0 | M | **Vendor Orders page** | Vendors cannot see their orders, so the menu link is hidden. | Vendor sees orders and updates fulfilment without buyer contact details. | PRD 3.4, 6 | 🔄 Built, needs a check |
| AM-025 | 🔴 P0 | S | **Show the full quote before approval** | Buyers see only the total and expiry date. | Vendor business name, items, delivery window, terms and notes are shown. | PRD 3.6 | 🔄 Built, needs a check |
| AM-026 | 🟠 P1 | M | **Let buyers reject a quote or ask for changes** | Buyers can only approve. | Both actions exist, a reason is required, and staff are told. | PRD 3.6 | 🔄 Built, needs a check |
| AM-027 | 🔴 P0 | L | **File uploads** | There is no upload anywhere. Dispute evidence sent to the API is silently dropped. | PDF, image and spreadsheet upload on requests, disputes, deliveries and vendor documents, with size and type limits. | PRD 3.2, 3.9 | 🔄 Built, needs a check |
| AM-028 | 🔴 P0 | M | **Vendor request list** | To quote, a vendor must type in a request ID that the app never shows them. | Vendor opens an assigned request and quotes from it. Needs AM-030. | DRD 2.4 | 🔄 Built, needs a check |
| AM-029 | 🔴 P0 | M | **Vendor quote pages** | View and Edit lead to "page not found", and Send does nothing. | Vendors can view, edit, send and cancel a quote, and save a draft. | DRD 2.4 | 🔄 Built, needs a check |
| AM-030 | 🔴 P0 | L | **Invite vendors to quote (RFQ)** | The database has a table for this, but no code uses it. | Staff pick vetted vendors by category and region, set a deadline and see responses. | PRD 3.4, Runbook 3.2 | 🔄 Built, needs a check |
| AM-031 | 🔴 P0 | L | **Request review workspace** | Staff can only change a status; View does nothing. Requests have no structured list of items. | Staff turn a request into items and quantities, use a checklist, add notes and see files. The checklist is the same for every category until Ops writes the per-category ones. | PRD 3.4, DRD 2.3 | 🔄 Built, needs a check |
| AM-032 | 🟠 P1 | M | **Quote curation** | Vendor quotes go straight to the buyer. Staff cannot compare, annotate or recommend. | Staff choose which 1–3 quotes the buyer sees and mark one as recommended. | BRD 4.1, PRD 3.4 | 🔄 Built, needs a check |
| AM-033 | 🟠 P1 | S | **Keep request status in step with its order** | A request stays Approved after its order is delivered or closed. | Request status follows the order. | PRD 3.2 | 🔄 Built, needs a check |
| AM-034 | 🟠 P1 | M | **Delivery verification** | A delivery marked Delivered does not update the order, and there is no approval screen. | Staff review proof and approve; only then can funds be released. | PRD 3.9, BRD 4.1 | 🔄 Built, needs a check |
| AM-035 | 🟠 P1 | M | **Raise a dispute in the app** | Buyers and vendors have no dispute screen. A new dispute does not mark the order Disputed. | Approved rules (Jan 2027, D-20): a buyer or vendor reports a problem from payment until the order is complete, with photos. The order and payout wait. An Admin settles it, and Finance makes any refund. Time limits are still open in D-11. | PRD 3.4, Runbook 3.5 | 🔄 Built, needs a check |
| AM-036 | 🟠 P1 | S | **Let vendors open disputes on their orders** | A dispute raised by the buyer appears in the vendor list but cannot be opened. | Vendor can read and respond to disputes on their own orders. | Runbook 3.5 | 🔄 Built, needs a check |
| AM-037 | 🟠 P1 | S | **Expire old quotes** | Nothing ever sets a quote to Expired. | A daily job expires them. | Architecture 4.2 | 🔄 Built, needs a check |
| AM-038 | 🟠 P1 | M | **Invoices and receipts** | Neither exists. | Buyer and Finance can download both for an order. Wording needs Legal and Finance. | PRD 3.9 | ⬜ |
| AM-039 | 🟠 P1 | S | **Delivery history** | Tracking shows only the current status; past steps are not saved. | Each change is saved with a time and shown in order. | PRD 3.8 | 🔄 Built, needs a check |
| AM-040 | 🔴 P0 | L | **Notifications by email, SMS and in the app** | The notifications module is empty. Nobody is told about quotes, payments or deliveries. | The events in PRD 3.10 reach the right person, and so do invitations, approved quotes, cancelled orders, vendor payments and refunds. An Updates page shows them in the app. Email goes through Resend and SMS through Termii (D-19) once the accounts exist. SMS only for payment, dispatch, delivery and disputes. | PRD 3.10, BRD 4.4 | 🔄 Built, but email and SMS have not been tried with real accounts |
| AM-041 | 🔴 P0 | M | **Password reset** | There is no screen, and the email is never sent. | A user can ask for a link by email and choose a new password. The link works once, for 30 minutes. Needs the Resend account. | PRD 3.1 | 🔄 Built, needs a check |
| AM-042 | 🟠 P1 | M | **Messages between buyer and Amana** | The database has a table, but no code uses it. | One conversation per order, with no direct buyer–vendor contact. | PRD 3.10 | 🔄 Built, needs a check |
| AM-043 | 🟠 P1 | M | **Edit and draft requests** | Edit Request leads to "page not found", and drafts cannot be saved. | Buyers can save a draft and edit until review starts. | PRD 3.2 | 🔄 Built, needs a check |
| AM-044 | 🟠 P1 | S | **Fix phone numbers at sign-up** | The form suggests `+234 801 234 5678`, which the API refuses because of the spaces. | Common Nigerian formats work and are saved one way. | PRD 3.1 | 🔄 Built, needs a check |
| AM-045 | 🟠 P1 | S | **Make "Use This Bundle" work** | The button opens an empty request form. | The form is filled in and the bundle is linked to the request. | PRD 3.3, DRD 2.2 | 🔄 Built, needs a check |
| AM-046 | 🟠 P1 | L | **Vendor application, profile and vetting** | The API can register a vendor, but there is no screen, document step or vetting checklist. | Approved rules (Jan 2027, D-22): the applicant adds a CAC certificate and the contact person’s ID. An Admin confirms the CAC number, tax number, a phone call and two references before approving. Vendors approved earlier stay approved. | PRD 3.5, Runbook 3.6 | 🔄 Built, needs a check |
| AM-047 | 🟠 P1 | S | **Correct the fit-out commission** | The 6% rate is stored under `OFFICE_FITOUT`, but the category is `RETAIL_FITOUT`, so 5% is charged. | Rate matches D-04. | PRD 3.7 | 🔄 Built, needs a check |

### Milestone 3: Grow

| ID | Priority | Size | Task | Why | Done when | Source | Status |
|---|---|---|---|---|---|---|---|
| AM-050 | 🟡 P2 | M | **Correct vendor performance and tiers** | On-time rate is really the share of orders now marked Delivered; closed orders count against the vendor. Tiers are set by hand. | Rates use promised and actual dates; tiers follow agreed thresholds. Each settled dispute also names who was responsible (Runbook 3.5). | PRD 3.5 | ⬜ |
| AM-051 | 🟡 P2 | M | **Working reports and CSV export** | Run Report, Generate Report and Export Data do nothing. GMV includes cancelled orders. | Reports use the chosen dates, exports download, and GMV has an agreed definition. | PRD 3.11 | ⬜ |
| AM-052 | 🟡 P2 | M | **Fee settings** | The 5% fee is written in the code. | Finance can change rates by category, with history. | PRD 3.7 | ⬜ |
| AM-053 | 🟡 P2 | L | **Agent screens** | Agents have no screens. | New Request, Collect Payment and View Projects, with SMS receipts. Needs AM-005. | PRD 3.12, DRD 2.5 | ⬜ |
| AM-054 | 🟡 P2 | L | **Work offline** | There is no offline message, saved form or sync. | A request filled in offline is sent when the connection returns. | PRD 3.2, DRD 2.1 | 🔄 Built, needs a check |
| AM-055 | 🟡 P2 | M | **Bundle pages by tier** | No detail page, item list, add-ons or Basic/Standard/Pro layout. | Matches DRD 2.2. | PRD 3.3, DRD 2.2 | 🔄 Built, needs a check |
| AM-056 | 🟡 P2 | M | **Link bundles to vendors and regions** | Not in the data model. | Staff can set a vendor pool per bundle. | PRD 3.3 | ⬜ |
| AM-057 | 🟡 P2 | S | **Two-factor settings for buyers and vendors** | The Manage link on the profile leads to "page not found". | Users can turn it on and off. | PRD 3.1 | 🔄 Built, needs a check |
| AM-058 | 🟡 P2 | M | **Map pin for delivery** | The fields exist, but there is no map. | Buyer can drop a pin. | PRD 3.2 | ⬜ |
| AM-059 | 🟢 P3 | L | **Advanced and partner features** | Financing, insurance, predictive analytics, SDKs, partner API and WhatsApp are marked complete but are not built. | Planned only after the MVP works end to end. | BRD 6.2 | ⬜ |
| AM-060 | 🔴 P0 | S | **Let vendors enter bank details** | No screen took them, and Finance cannot release money without them. | Approved rules (Jan 2027): only the vendor adds or changes them, with their password; every change is recorded; payouts to that vendor wait until Finance confirms the account by phone. Vendors also get a Profile page in their menu. | PRD 3.5 | 🔄 Built, needs a check |
| AM-061 | 🔴 P0 | S | **Privacy policy and terms** | The app collects names, phones, addresses and bank details, but has no policy or terms page, and sign-up asks for no agreement. | Both are linked from sign-up and every menu, and agreement is saved. Legal writes the wording. | Launch L2 | ⬜ |
| AM-062 | 🟠 P1 | S | **Find payments whose confirmation never arrived** | The order waits for Paystack's message. If it is lost, the buyer has paid but the order stays unpaid, and nobody is told. | Every 15 minutes the API asks Paystack about payments from the last 7 days that are still waiting, and records the paid ones. Not tried with a real Paystack account (AM-020). | PRD 3.7 | 🔄 Built, needs a check |
| AM-063 | 🟠 P1 | M | **Staff accounts and lost phones** | There is no screen to add staff, change roles or switch off an account. Staff who lose their authenticator phone cannot get back in. | Approved rules (Jan 2027, D-21): an Admin adds staff by email, changes roles and switches accounts off. Another Admin resets a lost authenticator, with a reason. Each change is recorded. Needs at least two Admins. | PRD 3.1 | 🔄 Built, needs a check |
| AM-064 | 🟠 P1 | S | **Let buyers cancel** | A buyer cannot withdraw a sent request or cancel an unpaid order. They must write to Amana. | Approved rule (Jan 2027): buyers can cancel a sent request or an order until they pay, and write to Amana after that. Before an order is cancelled, the API asks Paystack whether a payment has just been made. | — | 🔄 Built, needs a check |
| AM-065 | 🟠 P1 | S | **Stop Closed orders being marked Refunded by hand** | Staff can choose Refunded on a Closed order. No money moves, and the vendor was already paid. | Nobody can set Refunded by hand, on any order. | AM-022 | 🔄 Built, needs a check |

### Design and user experience

| ID | Priority | Size | Task | Why | Done when | Source | Status |
|---|---|---|---|---|---|---|---|
| UX-01 | 🔴 P0 | S | **Restore button and badge styling** | The web app does not load styles used only by shared components. Small buttons are 20px tall, and some status badges have no background. | Buttons and badges look as designed on every page. | DRD 4.4 | 🔄 Built, needs a check |
| UX-02 | 🔴 P0 | M | **Menu on phones for vendors and staff** | Below laptop size the sidebar disappears and nothing replaces it. Buyers do have a phone menu. | Every role can reach every section on a phone. | DRD 1, 3 | 🔄 Built, needs a check |
| UX-03 | 🔴 P0 | S | **Send each role to its own home after sign-in** | Everyone lands on the buyer dashboard, including vendors and staff. | Vendors reach the vendor portal and staff the admin area. | DRD 3 | 🔄 Built, needs a check |
| UX-04 | 🟠 P1 | S | **Remove or finish dead buttons and links** | View, Export Data, Add Vendor, Run Report, Generate Report, Send and Manage. | Nothing on screen does nothing. | DRD 1 | 🔄 Built, needs a check |
| UX-05 | 🟠 P1 | S | **Replace made-up figures** | The vendor dashboard shows two invented quotes. | Real numbers, or an honest empty state. | DRD 2.4 | 🔄 Built, needs a check |
| UX-06 | 🟠 P1 | M | **Home page that explains and reassures** | No Sign In link, no explanation of how Amana works, and no contact. | Visitors understand the service, can sign in and can reach support. | DRD 2.1 | 🔄 Built, except a support contact |
| UX-07 | 🟠 P1 | S | **Trust messages where decisions are made** | Escrow and vetting are not mentioned at quote approval or on bundles. | DRD 5.1 wording appears on approval, payment and bundle pages. | PRD 4, DRD 5.1 | 🔄 Built, needs a check |
| UX-08 | 🟠 P1 | M | **Step-by-step request form** | One long form, with no progress, review or confirmation page. | Four steps, a review, then a confirmation with ID and expected reply time. | DRD 2.1 | 🔄 Built, except a support contact |
| UX-09 | 🟠 P1 | M | **Lists that fit a phone** | Tables are cut off, hiding price and status. | Key details show as cards on phones. | DRD 1 | 🔄 Built, needs a check |
| UX-10 | 🟠 P1 | S | **Tell people when something fails** | Most admin pages show an empty list when loading fails, and failed changes show nothing. | Every failure shows a clear message and a retry. | DRD 5.2 | 🔄 Built, needs a check |
| UX-11 | 🟠 P1 | S | **Confirm status changes** | Requests, quotes and disputes change at one click. Orders and vendors ask first. | All status changes ask first. | DRD 1 | 🔄 Built, needs a check |
| UX-12 | 🟠 P1 | S | **Support and FAQ page** | No support contact anywhere in the app. | A Help page with 12 answers is linked from the menus, the profile page and the home page. It needs a phone number, email or WhatsApp number from you. | DRD 3.1, Launch C2–C3 | 🔄 Built, except a support contact |
| UX-13 | 🟡 P2 | S | **Plain words instead of codes** | Statuses now read as words. IDs still show as 9c900714. | Readable statuses and short references, such as AM-1042. | DRD 1 | 🔄 Built, needs a check |
| UX-14 | 🟡 P2 | S | **Keep the menu on every page** | It disappears on the new request, request detail and profile pages. | Same menu throughout. | DRD 3.1 | 🔄 Built, needs a check |
| UX-15 | 🟡 P2 | S | **Accessibility basics** | Many filters have no label, tap targets are as small as 17px, and some pages have two main headings. | Labels on all fields and tap targets of at least 44px. | DRD 6 | 🔄 Built, needs a check |
| UX-16 | 🟡 P2 | S | **One colour system** | Pages mix bright blue buttons with brand navy, and the amber accent is barely used. | Shared buttons used everywhere, in brand colours. | DRD 4.2 | 🔄 Built, needs a check |
| UX-17 | 🟡 P2 | S | **App icons** | The install icons do not exist, so the app cannot be installed properly on Android. | App installs with the Amana icon. | Launch E22 | 🔄 Built, needs a check |
| UX-18 | 🟠 P1 | L | **New visual design** | The app is tidy but generic: every page is white boxes on grey, and nothing looks like Amana. | One chosen direction, written down as a short design guide, then applied to buyer, vendor and staff pages. Needs D-13. | DRD 4 | 🔄 Built, needs a check |
| UX-19 | 🟠 P1 | S | **Fix visual faults** | On a laptop the budget is cut off on the buyer dashboard, and the buyer on the staff one. Titles run into prices in the staff quote list. All five vendor menu items have the same icon. Dates mix 02/01/2027 and 2 Jan 2027. Staff lists show FLEXIBLE. | Nothing is cut off or overlaps, each menu item has its own icon, and dates and codes read the same way everywhere. | DRD 1 | 🔄 Built, needs a check |
| UX-20 | 🟠 P1 | M | **Dashboards that show what to do next** | They lead with totals. A buyer with quotes ready finds that request last in the list, looking like all the others. | Buyers see quotes to review and payments due first, vendors see requests to quote with deadlines, and staff see what is waiting. Totals come after. | DRD 3.3 | 🔄 Built, needs a check |
| UX-21 | 🟠 P1 | M | **Compare quotes side by side** | Quotes are stacked in full at the bottom of the request, below its details and address. On a phone, buyers scroll back and forth to compare. | Price, delivery and terms of each quote are seen together, near the top, with the items one tap away. | DRD 2.1, PRD 3.6 | 🔄 Built, needs a check |
| UX-22 | 🟠 P1 | S | **Show where a request or order is** | Each page shows one status word. Buyers cannot see which steps are done or what comes next. | Steps from request to delivery, with the current one marked and who acts next. | DRD 1 | 🔄 Built, needs a check |
| UX-23 | 🟡 P2 | S | **One page header** | There are three header styles, often two or three titles on one page, and Back is a filled button that competes with the main action. | One title per page, Back as a quiet link, and one filled button for the main action. | DRD 4.4 | 🔄 Built, needs a check |
| UX-24 | 🟡 P2 | M | **Shorter lists on phones** | Each card repeats up to seven labels, so about two requests fit on a screen. | Title, status and the key figure show first, without labels, and the whole card opens the item. | DRD 1 | 🔄 Built, needs a check |
| UX-25 | 🟡 P2 | S | **Colours that carry meaning** | Most statuses share one teal, category and timing look like statuses, and the amber accent is almost unused. | Colour separates waiting, needs you, done and problem. Amber marks the thing to act on. | DRD 4.2 | 🔄 Built, needs a check |
| UX-26 | 🟡 P2 | M | **Home page and bundles that build trust** | No pictures, and emoji stand in for icons. Bundles look the same as any other box. | Real pictures, drawn icons and a clear first step. Needs photos and a logo. | DRD 2.1, 2.2 | 🔄 Built, except pictures |
| UX-27 | 🟡 P2 | S | **Show a missing budget correctly** | A request without a budget shows ₦0 - ₦0. | Shows "Not specified". | DRD 1 | 🔄 Built, needs a check |
| UX-28 | 🟠 P1 | S | **Sign out on a phone for buyers** | The only Sign out button is in the sidebar, which buyers do not get on a phone. | Buyers can sign out from their profile on any device. | PRD 3.1 | 🔄 Built, needs a check |

### Engineering and launch

Operations, legal and customer-readiness items stay in `amana-launch-readiness.md`.

| ID | Priority | Size | Task | Why | Done when | Source | Status |
|---|---|---|---|---|---|---|---|
| ENG-01 | 🔴 P0 | L | **Hosting setup** | The deploy steps point to an `infra/` folder that does not exist. There are no Docker files for the apps. | Staging runs from code in the repository. | Launch E1–E5 | ⬜ |
| ENG-02 | 🔴 P0 | M | **Automatic test of the full buying flow** | The only end-to-end test never ran and checked steps that do not exist. | `pnpm test:e2e` runs the real API on its own database, from sign-up to payout, with a part refund. It also runs on GitHub for every change, with a temporary database and Redis. | QA 2.3, Launch E16, E21 | 🔄 Built, needs a check |
| ENG-03 | 🟠 P1 | L | **Raise test coverage** | API tests cover about 40% of lines. Disputes and the money reports have none; the web app has no tests. | At least 80% of lines in the 14 services that handle orders, money and accounts, enforced in CI. The web app still has no tests of its own. | QA 2.1, Launch E17 | 🔄 Built, needs a check |
| ENG-04 | 🟠 P1 | S | **Switch on error tracking** | Sentry is installed but never started. | A test error appears in Sentry. | Launch E36 | 🔄 Built, needs a Sentry account to try |
| ENG-05 | 🟠 P1 | S | **Make rollback real** | The rollback job prints "completed successfully" without doing anything. | A rehearsed rollback works in under 15 minutes. | Launch E12 | ⬜ |
| ENG-06 | 🟠 P1 | S | **Choose one admin app** | `apps/admin` is a placeholder; the working admin pages are in `apps/web`. | One app remains (D-10). | Architecture | 🔄 Built, needs a check |
| ENG-07 | 🟠 P1 | M | **Complete the activity log** | Request, quote and delivery changes are not logged. Role changes save "TODO" as the IP address. | Every critical action records who, what and when. | BRD 5.3 | 🔄 Built, needs a check |
| ENG-08 | 🟡 P2 | S | **Load long lists in pages** | Most lists load every record at once. | Lists are paged. | Architecture 9 | 🔄 Built, needs a check |
| ENG-09 | 🟡 P2 | S | **Remove unused code** | Vendor scoring, recommendations and investor payouts are never called. | Code is used or removed. | — | ⬜ |
| ENG-10 | 🟠 P1 | S | **Correct the launch checklist** | Items marked done are not: E17, E19, E36, C1 and F4. | Checklist matches reality. Changed in January 2027; each owner should confirm their row. | Launch | 🔄 Built, needs a check |
| ENG-11 | 🟡 P2 | S | **Update the architecture document** | It disagrees with the code on versions, sign-in tokens, infrastructure tools and how two-factor works. | Document and code agree. | Architecture | 🔄 Built, needs a check |
| ENG-12 | 🟠 P1 | S | **Replace the local file storage program** | Docker can no longer download the MinIO images, so uploads do not work on a new computer. SeaweedFS passed our upload test. | `docker compose up` starts working file storage. | — | 🔄 Built, needs a check |
| ENG-13 | 🔴 P0 | S | **Database and file backups** | Nothing in the repository sets up backups, and no restore has been tried. | Daily backups run, and a test restore works. Part of hosting (ENG-01). | Launch E3 | ⬜ |

---

## 5. Recommendations and suggestions

| Type | Idea | Why |
|---|---|---|
| Do first | **Finish one complete order before adding features** | Request → quote → approval → payment → delivery → payout. Every gap in that chain blocks revenue. |
| Do first | **Pilot with 3–5 known buyers in Lagos, in one category** | It tests the process with real people while volumes are small enough to fix by hand. |
| Do first | **Get Legal and Finance advice on holding escrow before taking real money** | Launch items L3, L4 and L7 are not started, and the answer may change the payment design. |
| Recommended | **Treat a task as done only when someone has used it on screen** | The old backlog showed 100% because code existed, not because the feature worked. |
| Recommended | **Review this backlog weekly with product, design, engineering and operations** | Decisions in section 3 block more work than coding does. |
| Recommended | **Test the request and approval screens with five real buyers** | The QA plan asks for this, and it is cheapest before the payment screens are built. |
| Suggestion | **Send updates and quote links through WhatsApp** | The BRD says buyers already work there. SMS stays as the backup. |
| Suggestion | **Show a 24-hour countdown on each new request for staff** | It supports the promised first-quote time and shows late requests early. |
| Suggestion | **Let buyers reorder a past request in one step** | Supports the 40% repeat purchase goal. |
| Suggestion | **Save delivery addresses** | Contractors order to the same sites again and again. |
| Suggestion | **Show vendor tier and on-time rate beside each quote** | A strong trust signal in Runbook 3.2, once AM-050 makes the numbers right. |
| Suggestion | **Ask for a rating after delivery** | Gives the satisfaction score the BRD tracks, which nothing collects today. |

### Business ideas

Added 2 January 2027, in the order we suggest. They are ideas, not proven demand, and are not counted in the open tasks. **Before building one, talk to 10 buyers about it** and agree its rules. Those marked 🔒 touch payments, escrow, disputes or vendor vetting, so they also need sign-off.

| ID | Idea | Why | Smallest first test | Needs |
|---|---|---|---|---|
| BI-01 | 🔒 **Build from abroad.** Nigerians abroad pay for their own project at home, one stage at a time. An Amana inspector visits, and the vendor is paid when the stage is approved. | They worry the money will be misused. They are buyers here, not investors, so this is separate from UnityFund (D-07) and promises no return. | Run 3 family projects by hand, with photos and a short video for each stage. | Payment by stage (changes D-06), site visits, payments from abroad, D-15, D-18 |
| BI-02 | 🔒 **Amana Guarantee.** "Genuine, delivered, or your money back", up to a set limit. | The strongest answer to the fear of fakes. | Offer it on the first 10 orders and record what it costs. | Legal wording, a limit, money set aside per order, AM-022, AM-035 |
| BI-03 | **Checks for genuine goods.** Staff record serial numbers and photos, and the buyer gets a certificate. | Turns the guarantee into proof, and supports later claims. | Check panels and batteries by hand on the first solar orders. | A way to confirm numbers with each maker |
| BI-04 | **Care plans.** Yearly servicing for solar and sound systems. | Steady income and a reason to come back. | Offer one to each of the first solar buyers. | Installers, a price, D-17 |
| BI-05 | 🔒 **Finance from partner lenders.** The lender pays Amana, and the buyer repays the lender. Amana never lends its own money. | Solar and equipment are large one-time costs. | Agree one lender and send them 5 buyers. | A signed partner, buyer consent to share details, AM-061 |
| BI-06 | **WhatsApp photo to quote.** A buyer sends a picture of a handwritten list, and software turns it into items for staff to check. | Buyers already work in WhatsApp, and it saves staff typing. | Try 20 real lists and count the mistakes. | AM-040, a new integration |
| BI-07 | 🔒 **Delivery code.** The buyer gives the driver a code only after checking the goods. | Proof from the buyer as well as from staff. | Send codes by hand on the first orders. | AM-040, a rule for how it joins delivery approval (AM-021) |
| BI-08 | **Free weekly price list** for cement, steel, batteries and similar goods. | Brings people in and makes Amana the name they check. The BRD sells price data; the basic list would be free. | Publish one category each week for a month. | Staff to collect prices |
| BI-09 | 🔒 **Group buying.** Combine orders from schools, churches or contractors for bulk prices. | Lower prices that one buyer cannot get alone. | Combine one cement order for 3 to 5 buyers by hand. | Rules for a buyer who drops out |
| BI-10 | **Referral partners.** Architects, quantity surveyors and church networks. | They already advise people on what to buy. | Sign up 5 partners and track who they send. | A reward, paid openly |
| BI-11 | **Keep buyers and vendors on Amana.** | After one good order, they can deal directly and skip the fee. | Ask the first 10 buyers what would bring them back. | BI-02, BI-04, BI-05 and BI-12 are the reasons to stay |
| BI-12 | **Invoices that meet the new electronic rules.** | Small businesses are reported to start on 1 July 2027, so ready-made invoices could become a selling point. Confirm the date with the tax authority. | Ask an accountant what an Amana invoice must show. | AM-038, D-16 |

**Suggested order:** complete 10 real solar orders in Lagos by hand and record the profit on each. Then test BI-01 with 3 families.

---

## 6. Recently finished

- Buyers can approve a quote, with ownership, expiry and one-per-request checks.
- Admins must follow the order steps.
- View-only Finance page with payments and totals.
- Vendors see only their own records; buyers see only a vendor's business name; bank details are hidden.
- Payouts are blocked when bank details are incomplete or the order was disputed.
- All ten admin pages load real data; the vendor and buyer layouts are fixed.
- Checks run on every pull request, including database changes.

---

## 7. Product phases: status of every feature

Objectives, criteria and targets are unchanged from version 1.2. Only the status has been corrected.

### Phase 1: Buyer Request Intake
> **Objective:** Enable buyers to submit procurement requests via PWA with basic documentation upload and structured inputs.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🔴 **P0** | User registration and authentication (email/phone + OTP/MFA) | 🔄 | Email and password only; AM-001, AM-044, D-05 |
| 🔴 **P0** | Request creation workflow (category, description, location, budget, timeline) | 🔄 | Built, needs a check |
| 🔴 **P0** | Document upload (BOQs, sketches, PDFs, images, WhatsApp exports) | 🔄 | Built, needs a check; AM-027 |
| 🔴 **P0** | Draft-save and submit capability | 🔄 | Built, needs a check; AM-043 |
| 🔴 **P0** | Request status tracking (submitted → under review → sourcing → ...) | 🔄 | Shown, but stops at Approved; AM-033 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Users can register/authenticate securely; requests persist and are visible to ops.
- 📊 **Metrics:** Time to create request < 5 mins; > 95% successful submissions; > 60% user conversion.

---

### Phase 2: Authentication & User Management
> **Objective:** Secure user authentication with multi-factor authentication, account management, and role-based access.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🔴 **P0** | Registration (email/phone + OTP verification) | 🔄 | No code sent to confirm phone; D-05 |
| 🔴 **P0** | Login/logout with session management | 🔄 | AM-001, AM-009 |
| 🔴 **P0** | Password reset and account recovery | 🔄 | Built, needs the email account; AM-041 |
| 🔴 **P0** | Multi-factor authentication (SMS-based OTP) | 🔄 | Authenticator app, not SMS. Built, needs a check; AM-001, AM-057 |
| 🔴 **P0** | Profile management (details, preferences, notifications) | 🔄 | View only, apart from two-factor and the vendor’s bank details and documents |
| 🔴 **P0** | Role assignment (Buyer, Vendor, Admin, Agent) | 🔄 | Staff roles work on the Staff page; agents have no screen |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Secure auth standards met; MFA toggleable; user roles strictly respected.
- 📊 **Metrics:** > 90% successful registration; > 95% login rate; > 40% high-value users enable MFA.

---

### Phase 3: Buyer PWA Experience
> **Objective:** Responsive PWA for buyers to manage requests, view quotes, approve orders, and track fulfillment.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🔴 **P0** | Request submission and management dashboard | 🔄 | Built, needs a check; AM-043 |
| 🔴 **P0** | Quote viewing and approval workflow | 🔄 | Approving and rejecting are built and need a check; asking for changes is not (AM-026) |
| 🔴 **P0** | Order tracking (payment, fulfillment, delivery) | ⬜ | AM-023 |
| 🔴 **P0** | Notification center and alerts | 🔄 | Built, needs the email and SMS accounts; AM-040 |
| 🔴 **P0** | Document center (BOQs, invoices, warranties) | 🔄 | AM-027, AM-038 |
| 🔴 **P0** | Support and feedback channels | 🔄 | Help page and order messages are built; no support contact yet (UX-12) |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** PWA works offline on 80% of devices; critical workflows function without degradation.
- 📊 **Metrics:** > 70% PWA adoption; > 3 mins avg session; > 20% offline functionality usage.

---

### Phase 4: Admin Command Center
> **Objective:** Comprehensive admin tools to manage requests, vendors, quotes, orders, and platform operations.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🔴 **P0** | Request management dashboard (review, assign, escalate) | 🔄 | Review is built, not checked (AM-031); assigning and escalating are not |
| 🔴 **P0** | Vendor onboarding and approval workflow | 🔄 | Built, needs a check; AM-046 |
| 🔴 **P0** | Quote curation and approval | 🔄 | Built, not checked; AM-032 |
| 🔴 **P0** | Order tracking and fulfillment oversight | 🔄 | Built, needs a check; AM-034 |
| 🔴 **P0** | Dispute management and resolution | 🔄 | Built, needs a check; AM-035 |
| 🔴 **P0** | Financial reconciliation and escrow management | 🔄 | Payouts and refunds are built and need a check (AM-022) |
| 🔴 **P0** | Reporting and analytics (GMV, orders, disputes, vendor performance) | 🔄 | Summary counts only; AM-051 |
| 🔴 **P0** | Bulk operations and CSV export | 🔄 | One Finance export in the API, no screen; AM-051 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Admins manage 100+ concurrent requests; quote-to-approval < 24h; dispute resolution < 72h.
- 📊 **Metrics:** Admin review < 5 mins; > 90% processed within SLA; Vendor approval < 48 hours.

---

### Phase 5: Vendor Module
> **Objective:** Dedicated vendor portal for quote management, order fulfillment, and performance tracking.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🔴 **P0** | Vendor registration and verification | 🔄 | Built, needs a check; AM-046 |
| 🔴 **P0** | Quote creation and management (per assigned requests) | 🔄 | Create works; AM-028, AM-029 |
| 🔴 **P0** | Line-item pricing and specification | 🔄 | Works; AM-003 |
| 🔴 **P0** | Quote submission and revision workflow | 🔄 | AM-002, AM-029 |
| 🔴 **P0** | Order fulfillment tracking | 🔄 | Deliveries only; AM-024 |
| 🔴 **P0** | Performance dashboard (conversion rates, ratings, payment history) | ⬜ | AM-050, UX-05 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Vendors can verify details, create/submit structured quotes, and track performance.
- 📊 **Metrics:** Quote response rate > 70%; quote-to-order conversion > 40%; vendor retention > 80%.

---

### Phase 6: Quotes & Orders
> **Objective:** Structured quote management and order fulfillment workflows with escrow integration.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🔴 **P0** | Quote creation from requests (vendor side) | 🔄 | Built, not checked; AM-004, AM-028 |
| 🔴 **P0** | Quote comparison and selection (buyer side) | 🔄 | Select works, no comparison; AM-025 |
| 🔴 **P0** | Order confirmation and payment processing | 🔄 | Order and Paystack payment work; not tried with a real Paystack account; AM-020 |
| 🔴 **P0** | Escrow hold and release mechanisms | 🔄 | Built, needs a check; AM-021 |
| 🔴 **P0** | Delivery tracking and acceptance | 🔄 | Built, needs a check; AM-034 |
| 🔴 **P0** | Invoice generation and payment reconciliation | ⬜ | AM-038 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Quotes are comparable apples-to-apples; escrow mechanisms protect both parties.
- 📊 **Metrics:** Quote comparison completion > 85%; On-time delivery > 90%; Payment success > 98%.

---

### Phase 7: Bundles & Catalogs
> **Objective:** Pre-configured procurement bundles for common use cases (church AV, solar kits, office fit-outs).

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟠 **P1** | Bundle creation tools for ops team | ✅ | Create, edit and remove work |
| 🟠 **P1** | Category-specific bundle templates & customization | 🔄 | Built; AM-055 |
| 🟠 **P1** | Price range and specification standards | 🔄 | Built, not checked; AM-055 |
| 🟠 **P1** | Vendor assignment for bundle fulfillment | ⬜ | AM-056 |
| 🟠 **P1** | Marketing and promotion tools for bundles | ⬜ | AM-059 |
| 🟠 **P1** | Buyer browsing and selection interface | 🔄 | Browse works, select does not; AM-045 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Bundles reduce procurement time by 50%; Bundle satisfaction rate > 90%.
- 📊 **Metrics:** Time to bundle selection < 2 minutes; Modification rate < 20%; Repeat purchases > 40%.

---

### Phase 8: Logistics & Fulfillment
> **Objective:** Integrated logistics management for order delivery, tracking, and acceptance.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟠 **P1** | Delivery scheduling, routing, and 3PL integration | ⬜ | AM-059 |
| 🟠 **P1** | Real-time shipment tracking & timeline history | 🔄 | History is built and needs a check (AM-039); no live updates |
| 🟠 **P1** | Digital proof of delivery (photos, signatures) | 🔄 | AM-027, AM-034 |
| 🟠 **P1** | Exception handling (delays, damages, shortages) | 🔄 | Problems can be reported and settled; no alerts for late deliveries |
| 🟠 **P1** | Return and exchange management | ⬜ | AM-059 |
| 🟠 **P1** | Shipment status management & role-based tracking | ✅ | Works for each role |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Verifiable delivery tracking on all orders; exceptions flagged systematically.
- 📊 **Metrics:** On-time delivery > 90%; Exception rate < 5%; Satisfaction score > 4.0/5.0.

---

### Phase 9: Finance & Escrow
> **Objective:** Advanced financial tools for escrow management, payment splitting, and financing options.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟠 **P1** | Multi-party escrow accounts & milestone releases | ⬜ | AM-021, D-06 |
| 🟠 **P1** | Financing application and approval | ⬜ | AM-059 |
| 🟠 **P1** | Insurance integration for high-value orders | ⬜ | AM-059 |
| 🟠 **P1** | Automated reconciliation, reporting, and balance tracking | 🔄 | Totals and one export; AM-051 |
| 🟠 **P1** | Chargeback and refund processing capabilities | 🔄 | Refunds are built (AM-022); chargebacks are not |
| 🟠 **P1** | Payment splitting functionality | 🔄 | Calculated and recorded; the transfer is made by hand. AM-021 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Financial transactions are secure/compliant; escrow releases strictly follow conditions.
- 📊 **Metrics:** Transaction success > 99%; Time to release < 2 hours; Financial dispute rate < 2%.

---

### Phase 10: Dispute Resolution
> **Objective:** Structured process for handling disputes between buyers, vendors, and Amana.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟡 **P2** | Dispute initiation, severity classification, and documentation | 🔄 | Built, needs a check; the responsible party is not recorded yet (AM-050) |
| 🟡 **P2** | Evidence submission and review | ⬜ | AM-027 |
| 🟡 **P2** | Mediation, escalation, and resolution workflows | 🔄 | Settling works; no time limits or escalation yet (D-11) |
| 🟡 **P2** | Legal and compliance integration | ⬜ | AM-059 |
| 🟡 **P2** | Dispute status tracking (open → investigation → resolved → closed) | ✅ | Works for staff |
| 🟡 **P2** | Dispute analytics, reporting, and prevention insights | 🔄 | Counts on screen, analysis in the API only; AM-051 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Disputes resolved within SLA timelines; outcomes are fair and consistent.
- 📊 **Metrics:** Resolution time < 7 days; Satisfaction with resolution > 80%; Recurring disputes < 10%.

---

### Phase 11: Reporting & Analytics
> **Objective:** Comprehensive business intelligence for internal teams and key customers.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟡 **P2** | Customizable dashboards with key metrics for different roles | ⬜ | AM-051 |
| 🟡 **P2** | Advanced filtering, drill-down, and date ranges | 🔄 | In the API, not on screen; AM-051 |
| 🟡 **P2** | Scheduled report generation and distribution | ⬜ | AM-051 |
| 🟡 **P2** | Benchmarking, predictive analytics, and market insights | ⬜ | AM-059 |
| 🟡 **P2** | Request, order, revenue, and dispute trend reporting | 🔄 | In the API, not on screen; AM-051 |
| 🟡 **P2** | API access for key enterprise customers | ⬜ | AM-059 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** All key business metrics are visible/actionable; reports distribute reliably.
- 📊 **Metrics:** Report accuracy > 99%; Delivery success > 98%; User engagement > 50%.

---

### Phase 12: Agent-Assisted Flows
> **Objective:** Tools for field agents to assist buyers with request creation and order tracking.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟡 **P2** | Agent-specific application, registration, and profile management | 🔄 | API only; AM-053 |
| 🟡 **P2** | Offline request capture and sync | 🔄 | API only; AM-053, AM-054 |
| 🟡 **P2** | Cash collection and payment verification | 🔄 | Switched off; AM-005 |
| 🟡 **P2** | Authorization, RBAC, and audit logging for all activities | 🔄 | AM-005, ENG-07 |
| 🟡 **P2** | Commission tracking, payouts, and performance management | ⬜ | AM-053 |
| 🟡 **P2** | Customer handoff and relationship continuity | ⬜ | AM-053 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Agents can operate offline and sync; cash securely logged; strict audit logging active.
- 📊 **Metrics:** Agent-generated conversion > 70%; Agent retention > 85%; Efficiency > 10 requests/day.

---

### Phase 13: Advanced Vendor Management
> **Objective:** Sophisticated vendor onboarding, evaluation, and management tools.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟡 **P2** | Automated vendor onboarding and compliance tracking | ⬜ | AM-046 |
| 🟡 **P2** | Continuous performance evaluation and tier management | 🔄 | Formula is wrong and unused; AM-050 |
| 🟡 **P2** | Advanced vendor metrics, analytics, and top vendor rankings | 🔄 | Code is unused; AM-050, ENG-09 |
| 🟡 **P2** | Smart vendor recommendation system | 🔄 | Code is unused; ENG-09 |
| 🟡 **P2** | Performance incentive programs | ⬜ | AM-059 |
| 🟡 **P2** | Vendor communication and collaboration tools | ⬜ | AM-059 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Consistent performance measurement; underperformers managed; intelligent recommendations.
- 📊 **Metrics:** Onboarding time < 24 hours; Rating coverage 100%; Intervention improvement > 60%.

---

### Phase 14: Integration APIs
> **Objective:** Public APIs for third-party integrations with ERP, accounting, and supply chain systems.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟢 **P3** | RESTful APIs with OAuth 2.0, API keys, and Sandbox testing | ⬜ | AM-059 |
| 🟢 **P3** | Webhooks processing, signature validation, and event notifications | 🔄 | AM-008 |
| 🟢 **P3** | Payment gateway integrations (Paystack, Flutterwave) | 🔄 | Paystack payments move the order to Paid; Flutterwave is not supported; AM-020 |
| 🟢 **P3** | WhatsApp Business, SMS, and Shipping provider integrations | 🔄 | SMS is built; WhatsApp and shipping are not; AM-040, AM-059 |
| 🟢 **P3** | Rate limiting and usage analytics | 🔄 | Rate limits work, no usage analytics |
| 🟢 **P3** | SDKs for popular development platforms | ⬜ | AM-059 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Security standards met; webhooks correctly validated; external integrations function reliably.
- 📊 **Metrics:** API response time < 500ms; API uptime > 99.5%; Developer satisfaction > 4.0/5.0.

---

### Phase 15: UnityFund Capital Layer
> **Objective:** Integration with diaspora capital platform for funding community projects.

**📋 Features**
| Priority | Feature | Status | What exists, and the tasks that finish it |
|----------|---------|--------|---|
| 🟢 **P3** | Funding pool creation, capital request approval, and management | 🔄 | API only; D-07 |
| 🟢 **P3** | Investment tracking, balance monitoring, and risk assessment | 🔄 | Switched off; AM-006 |
| 🟢 **P3** | Project milestone-based fund allocation and disbursement | ⬜ | D-07 |
| 🟢 **P3** | Capital layer funding directly routing to procurement orders | ⬜ | D-07 |
| 🟢 **P3** | Investment return calculations and investor payout processing | 🔄 | Calculated, never paid; D-07 |
| 🟢 **P3** | Investor reporting and strict compliance with capital regulations | ⬜ | D-07 |

**🎯 Acceptance Criteria & Metrics**
- 🎯 **Criteria:** Strict capital compliance; funding aligns to milestones; accurate investor reporting.
- 📊 **Metrics:** Deployment success > 90%; Project completion > 85%; Investor return rate > 80%.

---

## 8. Prioritization Rationale

Prioritization follows the formula: **Priority = (Impact × Reach) / Effort**

| Symbol | Priority | Description |
|---|---|---|
| 🔴 | **P0 (Critical)** | Core functionality without which the business model fails |
| 🟠 | **P1 (Important)** | Significant value-add that improves UX and business metrics |
| 🟡 | **P2 (Valuable)** | Good-to-have features that provide incremental value |
| 🟢 | **P3 (Nice to Have)** | Low priority features with limited business impact |

**Strategy:** Early phases focus on establishing the core procurement marketplace loop (request → quote → order → fulfillment). Later phases enhance operational efficiency, financial flows, and advanced features.

---

## 9. Success Metrics & KPIs

**📈 Overall Business Metrics**
| Measured today? | Metric |
|---|---|
| 🔄 | Monthly Gross Merchandise Value (GMV) |
| 🔄 | Number of active buyers and vendors |
| ⬜ | Repeat purchase rate |
| ⬜ | Average order value (AOV) |
| ⬜ | Customer acquisition cost (CAC) vs lifetime value (LTV) |

**⚙️ Operational Metrics**
| Measured today? | Metric |
|---|---|
| ⬜ | Request-to-fulfillment cycle time |
| 🔄 | Quote response rate and conversion |
| 🔄 | On-time delivery rate |
| 🔄 | Dispute rate and resolution time |
| ⬜ | Platform uptime and performance |

**⭐ Quality Metrics**
| Measured today? | Metric |
|---|---|
| ⬜ | Customer satisfaction (CSAT/NPS) |
| ⬜ | Vendor satisfaction and retention |
| ⬜ | Quality ratings for delivered orders |
| ⬜ | Escrow and payment security incidents |
| ⬜ | User-reported bugs and issues |

> *These metrics are reviewed weekly by the product team and monthly by leadership.*

---

## 10. Dependencies & Assumptions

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