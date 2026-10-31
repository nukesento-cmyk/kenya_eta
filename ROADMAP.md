# eTAhelp Roadmap

Phases are ordered by dependency, not by calendar date. A phase is finished when its workflows are tested end to end, not when the code exists. The next phase starts only when there is evidence (paying customers, partner interest) that justifies it.

Status key: ✅ done · 🟡 in progress · ⬜ not started

## Where we are

The traveler flow and the staff operations loop work end to end in a real browser (`apps/web/e2e/traveler-journey.spec.ts` passes): sign-up → case → upload → Paystack checkout → webhook → paid → correction → approval → portal handoff → close, with staff two-factor sign-in. Phase 3's payment scenarios are all automated (`apps/web/e2e/payments.spec.ts`).

---

## Phase 3: Prove the payment loop ✅

**Goal:** one traveler can go from sign-up to a paid case, and the system can't be tricked into marking an unpaid case as paid.

| | Item | Notes |
| --- | --- | --- |
| ✅ | Auth → profile trigger | `supabase/migrations/0001_auth_profile_trigger.sql` |
| ✅ | Real case creation and case page | Questionnaire, timeline, fee, Pay button |
| ✅ | Server-side checkout | Price from `price_versions`; ownership, completeness and already-paid checks |
| ✅ | Hardened Paystack webhook | Fails closed without a secret; one transaction; duplicate events are no-ops; amount mismatch isn't fulfilled |
| ✅ | `pnpm typecheck` and `pnpm test` pass | |
| ✅ | Paystack test keys in `apps/web/.env.local` | |
| ✅ | Checkout and receipt pages use the new order service | |
| ✅ | Run the five payment scenarios | All automated in `e2e/payments.spec.ts` with signed test webhooks, plus double payment (a replaced checkout paid late) |

**Exit criteria:** each scenario behaves correctly in the test environment:

1. ✅ Successful payment → order `paid`, case `in_progress`, receipt shown.
2. ✅ Failed card → order stays `pending`, case not advanced.
3. ✅ Checkout abandoned → nothing paid; the traveler can retry, and the new checkout replaces the old one.
4. ✅ Same webhook delivered twice → one payment row, no double fulfilment.
5. ✅ Amount mismatch → payment recorded as `failed`, `payment_amount_mismatch` event, order not paid.
6. ✅ Double payment (an old, replaced checkout paid after another) → not fulfilled twice; `payment_needs_refund` event and a staff email. Staff refund it from the case page (**Duplicate payments**); the traveler is told it was the duplicate that was refunded.

Still worth doing once by hand in Paystack's test checkout: pay with a test card that declines, then one that succeeds, to see Paystack's own screens.

---

## Next: Launch readiness for individual travelers ⬜

**Goal:** real travelers can safely pay real money.

Everything left for launch, with who does it, is in **`docs/runbooks/launch-checklist.md`**.

**Product**
- ✅ Staff review queue in `/admin`: queue tabs, assign to me, document viewing, request corrections, move cases through `under_review` → `ready_for_handoff` → `handed_off` → `completed`, cancel with reason. All rules in `features/cases/workflow.ts`.
- ✅ Case messages and correction requests (plus staff-only internal notes).
- ✅ Email notifications (`features/notifications/case-notifications.ts`) for payment, correction requests, messages, handoff, completion and cancellation. Emails carry no personal data, only a sign-in link.
- ✅ Email retries: every email is written to `email_outbox` first, then sent; failures are retried by `/api/cron/send-emails` every 10 minutes with backoff (1 min → 6 h) and marked `failed` after 6 attempts. One send per email even if the job and the app overlap. Sent rows are deleted after 30 days, and an account deletion removes that traveler's rows. Runs as a Netlify scheduled function (any plan; see `docs/runbooks/environments.md`).
- Choose a production email provider, verify the sending domain (SPF/DKIM), set `SMTP_URL` and `EMAIL_FROM`.
- ✅ Handoff screen pointing to the official portal (etakenya.go.ke), where the traveler confirms they submitted.
- ✅ Itemised receipts (`/cases/[id]/receipt`): seller details, receipt number, who was billed, the eTAhelp fee as its own line, the government eTA fee shown as "Not included", refunds, and a print / save-as-PDF button.
- Tax invoices: ask the accountant whether receipts must be issued through KRA eTIMS (and whether VAT applies) before taking live payments. If so, send each paid order to eTIMS from the Paystack webhook and print the eTIMS invoice number on the receipt.
- ✅ Full refunds from the staff case page (`features/refunds/service.ts`): Paystack refund API, `refunds` table, `refund.*` webhooks reconciled by transaction reference, traveler email when processed. Refunds started in the Paystack dashboard are picked up too. Partial refunds aren't supported yet.

**Platform**
- ✅ Session refresh (`apps/web/src/proxy.ts`) for Supabase auth, so sessions don't silently expire.
- ✅ Row Level Security on every public table (`0004_enable_rls.sql`), tested with an anonymous visitor and two unrelated travelers. `pnpm --filter @etahelp/db db:check-rls` fails if a table is missing it — add it to CI once CI has a database.
- ✅ Central permission checks (`lib/permissions.ts`, `staff_members` table with admin / reviewer / support / finance roles) replace the `STAFF_EMAILS` allow-list.
- ✅ Least-privilege staff area: menus show only what the role can use; finance can't see answers or documents, support can't see documents or payments. New **Payments** page (admin, finance) and **Staff** page (admin: add, remove, change roles, reset authenticators, with audit log). Storage only releases documents to sessions that passed the authenticator check. Role matrix in the README; `e2e/roles.spec.ts` checks it.
- ✅ Readable secondary text: 74 places used the near-white background colour for text (1.1:1 contrast). They now use a dedicated `mutedForeground` colour (7.6:1), and `tests/no-faint-text.test.ts` stops it coming back. Admins can change the site's colours on **Appearance**, with a live preview; unreadable combinations (below WCAG AA 4.5:1) can't be saved.
- ✅ Full Kenya eTA questionnaire (version 2): personal details exactly as on the passport (surname, given names, place and country of birth, home address), passport details (number typed twice, type, issuing country, issue and expiry dates, blank page), travel plans (purpose, dates, how you arrive, flights or crossing point, where you stay), supporting documents by purpose (photo, return ticket, hotel booking, invitation letter, company registration, host's ID) and declarations (cash over USD 10,000, funds and return ticket, government fee, truthfulness). Checks before payment: matching passport numbers, passport valid 6 months past arrival, arrival not in the past, departure after arrival. Cases started on version 1 keep it. Version 3 (same questions) drops the fee amount from the government-fee declaration: the site never states the government fee, since the Government can change it; the official portal shows it.
- Ask the adviser to confirm the questionnaire against the current official form before launch (the portal can change), including whether gender, occupation or previous travel history are also required.
- ✅ Case workspace redesign: inside a case the sidebar becomes the case's own section tree (Overview, Personal details, Passport, Travel details → Purpose / Arrival & departure / Accommodation, Supporting documents, Review & confirmation) with progress, status marks from live validation, conditional sections and a drawer on phones. Answers are kept while moving between sections and saved on leaving one. One configuration per service tier (`apps/web/src/lib/workflow/config.ts`) drives the same components. New parent navigation (Overview, Create Case with the three services, My Cases, Support & Messages, Settings), a service-picker Create Case page, a Support & Messages inbox, Help and Official Resources pages, and one footer on every screen.
- Give the three tiers genuinely different sections once their questionnaires differ (today they share the Kenya eTA questions; only the wording on the review step differs).
- ✅ Public site: a three-zone header (menus left and right, the logo centred with the tagline) with dropdowns for How it works, Pricing, Help and About, and a "Menu" drawer on phones; a full home page (steps, benefits, prices, what we do and don't, questions); sectioned How it works, Pricing and About pages; Contact (form to the team inbox, rate-limited), FAQ, Refund & cancellation and Cookie pages; branded 404, error, loading and "no access" screens.
- ✅ Email addresses: support, privacy, contact-form and team-alert addresses default from `.env` and admins can change them on **Staff → Email addresses** (audited). Everyone can change their own sign-in email from Settings, confirmed by email.
- ✅ Responsive staff area: drawer menu on phones and tablets, and tables that become labelled cards. The staff case page has shortcuts to Actions, Answers, Documents, Messages and Timeline on phones, full-size buttons, and times shown in Kenya time (EAT) whatever the server's time zone. Form fields use 16px text on phones so iPhones don't zoom in.
- ✅ Guides (blog) and search: answer-first MDX posts in `apps/web/content/blog/{traveler,business}` with a required answer box, TL;DR, one common-mistake callout, category, tags and related posts, enforced at build time (posts must also link to two other posts and a product page, and never name a brand). Index by category; related posts scored by category and tags; "What to do next" card per brand. A **Writer** staff role previews drafts and works on posts an admin assigns (by email, with a starting file or a GitHub pull request). Admins publish and unpublish from **Staff → Blog**: a post goes live with the drafts it links to, nothing is published that would break the build, and every change is in the audit log (see `docs/blog-writing.md`). SEO/GEO/AEO: title template and canonical URLs, sitemap, robots.txt (AI crawlers allowed on public pages), `/llms.txt`, noindex on private areas, and structured data (WebSite, Organization, BlogPosting, FAQPage, BreadcrumbList). Eleven posts (eight traveler, three business), each with official sources and a "Checked" date under the answer box.
- ✅ Case assignment: admins assign any case to an admin or reviewer from the case page (reviewers can still take a case themselves). The assignee is emailed, the queue has Everyone's / Assigned to me / Unassigned views, and each assignment is in the audit log.
- ✅ System status page for admins (`/admin/system`) and a public health check (`/api/health`) for uptime monitoring. **Before launch:** open System status on production and fix everything it flags; point an uptime monitor at `/api/health`.
- ✅ Audit log for admins (`/admin/audit`): case decisions, refunds, staff and role changes, data exports and deletions, retention purges and settings, filterable by category. Staff now open documents through `/admin/documents/[id]`, which records every view and issues a 60-second link (instead of 5-minute links for every document on page load).
- ✅ Two-factor sign-in for staff (authenticator app, TOTP). Every staff page and action requires it; first visit walks through setup. Enable TOTP in the hosted Supabase project before launch.
- ✅ Uploads are checked by their actual content (PDF/PNG/JPEG file signatures) and real size, not the browser's claim; rejected files are deleted. No new uploads once a case is locked.
- ✅ Retention: a daily job (`/api/cron/purge-documents`, Netlify scheduled function) deletes documents and clears answers 30 days after a case closes, or after 90 days for abandoned unpaid drafts. Orders, payments and refunds are kept. Periods set by `DOCUMENT_RETENTION_DAYS` / `ABANDONED_CASE_RETENTION_DAYS`; confirm them with your data-protection adviser.
- ✅ Decided: launch without antivirus scanning, relying on the content checks, short-lived links and retention above; add a self-hosted ClamAV worker when staff need to download documents, volume grows, or documents go to another system. See `docs/decisions/0001-document-malware-scanning.md`.
- ✅ Error monitoring with Sentry (`src/instrumentation*.ts`, `src/lib/sentry-scrub.ts`): server, browser and edge errors; no session replay; user identity, cookies, headers, request bodies, query strings and email addresses are stripped before sending. Create the Sentry project (EU data region if available) and set `NEXT_PUBLIC_SENTRY_DSN` in production.
- 🟡 Backups: plan and restore procedure written (`docs/runbooks/backup-and-restore.md`). Supabase backups don't cover uploaded files; decided not to back those up separately (short-lived, re-uploadable). **To do:** production on the Supabase Pro plan, and run the first restore drill before launch.
- ✅ Playwright end-to-end test (`apps/web/e2e/traveler-journey.spec.ts`): sign-up → case → upload → pay → correction → approve → handoff → close, plus a cross-traveler access check. Runs locally and in CI (`.github/workflows/ci.yml` starts Supabase, seeds it and runs the test against a production build). Needs the repository secret `PAYSTACK_TEST_SECRET_KEY`.
- ✅ Questionnaire labels linked to their inputs (screen readers, WCAG 2.2 AA) and validation errors shown when submitting.
- 🟡 Staging: setup and release steps written (`docs/runbooks/environments.md`). **To do:** create the staging Supabase project, the Netlify site with `staging` branch deploys, and their environment variables.

**Business and compliance**
- Paystack live-key approval for the Kenyan business entity; M-Pesa enabled if wanted.
- 🟡 Kenya Data Protection Act review with a qualified adviser: draft privacy notice, terms and refund policy are in the "eTAhelp — Privacy Notice and Terms of Service" doc, with open questions.
- ✅ Terms + Privacy acceptance: required at sign-up (`profiles.terms_version`, `terms_accepted_at`) and at checkout (`orders.terms_version`), versioned by `LEGAL_VERSION` in `apps/web/src/lib/legal.ts`. `/privacy` and `/terms` now match what the app does and show a draft notice until signed off (`LEGAL_STATUS`).
- ✅ Self-service data rights on `/account`: **Download my data** (`/api/account/export`, a JSON file with profile, cases, answers, timeline, messages, documents with 15-minute download links, payments and refunds) and **Delete my account** (type DELETE to confirm; `features/account/delete.ts`). Deletion removes documents, answers, message text, name, email and the sign-in, cancels unpaid cases, keeps anonymised orders, payments and refunds, and is blocked while a paid case is being worked on or for staff. Each deletion is tracked in `deletion_requests` and the audit log.
- **ODPC registration — decided: after launch**, under the small-organisation exemption (turnover below KES 5 million *and* fewer than 10 employees; Registration Regulations 2021, reg. 13). **Register before crossing either threshold** — processing without a required registration is an offence (reg. 18). Adviser to confirm eTAhelp isn't a must-register sector (hospitality and transport firms are).
- Terms of service and refund policy that match what the product actually does.

**Exit criteria:** the launch acceptance checklist in the product vision is met, and a handful of real travelers have completed paid cases end to end.

---

## eTAhelp Business 🟡

**Goal:** organizations manage many travelers' cases from one account.

- ✅ Self-serve sign-up at `/org`: the creator is the owner. A person can be in several organisations and switches between them (`/org/new` for another).
- ✅ Team: invite by email (14-day link, or "Join" on `/org` for the invited address), owner/member roles, remove or leave. At least one owner always; cases a departing member started pass to an owner. Max 30 invitations a day per organisation.
- ✅ Cases for travelers: a member starts a case with the traveler's name and email, fills it in, then asks the traveler to confirm. The traveler checks the details and confirms (or says what's wrong) from an emailed link, without an account. Payment is blocked until the confirmation covers the current answers; any later change needs a new confirmation. Confirmations and declines are on the case timeline and emailed to whoever asked.
- ✅ Traveler uploads: a member can email the traveler a separate 14-day link (`/upload/<token>`) to upload their own passport page, photo and bookings while the case is prepared (or corrected). Only the documents their trip currently needs are shown; files get the same content and size checks and go straight into the case.
- ✅ Org dashboard (`/org`): counts by stage and a "Needs your action" list; `/org/cases` filters by stage and searches travelers. Stages: being prepared, waiting for traveler, traveler declined, changed since confirmation, ready to pay, payment started, with our team, changes requested, ready to submit, done.
- ✅ Bulk import (CSV, up to 200 rows): every row checked against the questionnaire's own rules; good rows become draft cases, bad rows are reported by line. Template and column help on the page.
- ✅ Payment: per case at the standard price, by any member; the order and receipt are in the organisation's name; `/org/billing` lists payments.
- ✅ Volume pricing: automatic discounts by cases per calendar month (Kenya time), tiers set by admins (defaults 10% from case 10, 15% from 25, 20% from 50), shown at checkout and on Billing.
- ✅ Monthly invoices for trusted organisations: admins turn it on with a credit limit; "Add to invoice" sends the case to our team at once; a daily job issues last month's invoices on the 1st (due in 14 days) and emails them; paid by Paystack (webhook) or recorded as a bank transfer by finance. Overdue or over the limit: pay per case. Staff can take a case off an open invoice.
- ✅ Assignment: a case can be assigned to a member, who gets its emails; "Assigned to me" filter.
- ✅ Export: owners download the case list with charges as CSV (no passport details); audited.
- ✅ Staff (superadmins): **Organisations** page (list, members, invitations, cases, payments) and pause/restore with a reason. Business details on the staff case page. Every organisation action is in the audit log (Organisations).
- ✅ Data protection: organisation cases are left out of a member's own data export; account deletion asks members to leave first; retention also clears the traveler's name and email; the confirmation page is noindex and sends no referrer.
- **Before launch:** adviser to review the traveler confirmation wording and the Privacy Notice (organisations as the party collecting traveler data; eTAhelp's role).
- Not built yet: credit notes for issued invoices (adjust by hand for now), invoice reminders before and after the due date, eTIMS invoices (if the accountant says they're needed). `business_plans` is unused.
- Validate with real travel agencies, recruiters and companies **before** building beyond this version.

##  Partner and referral network ⬜

- Referral links and partner codes, lead attribution (`profiles.referred_by_partner_id`).
- Commission records: earned → approved → paid, with payout history.
- Partner portal with their own statements only.

Build this only once case delivery and payments run reliably, so partners aren't selling a service that can't yet be delivered.

## Phase 4: Expansion ⬜

- **Mobile (Expo):** reminders, checklists and status updates, using the same backend APIs and business rules. A scaffold already exists in `apps/mobile`.
- **Intelligence (FastAPI):** document extraction and data validation, only for use cases that show a measurable benefit. A placeholder already exists in `apps/app`.
- More travel-documentation services once their rules and commercial value are proven.
- Operational analytics and workflow automation.

---

## Known issues and cleanup

Fix these before launch. Most are small.

| Priority | Issue | Fix |
| --- | --- | --- |
| ✅ Fixed | `vercel.json` sent every `/api/*` request to the (empty) Python service, which would have swallowed the Paystack webhook | Python service removed from `vercel.json`; re-add it under its own prefix (e.g. `/py/*`) when it exists |
| ✅ Fixed | Nothing refreshed Supabase sessions | Added `apps/web/src/proxy.ts` |
| 🟡 | Pushed to GitHub | Add the `PAYSTACK_TEST_SECRET_KEY` repository secret so CI's end-to-end job runs; move the repository to a free organisation before giving anyone else access (see `docs/blog-writing.md`) |
| ✅ Fixed | Two migration folders: `packages/db/drizzle/` (stale) and `supabase/migrations/` (live) | Deleted `packages/db/drizzle/` |
| ✅ Fixed | Two Supabase configs (`supabase/` and `apps/web/supabase/`) on the same ports | Deleted `apps/web/supabase/` |
| ✅ Fixed | The CI `api` job targeted `apps/api` (empty route files) | Removed the job and the folder |
| ✅ Fixed | `db:seed:all` didn't seed prices | Prices added to the script |
| ✅ Fixed | Cases were created with the assistance tier as the questionnaire code, so case creation failed and no price matched | Cases now store their tier (`cases.service_catalog_id`) separately from the questionnaire |
| Low | Vision doc still says Stripe in the architecture and security sections | Update to Paystack |
| ✅ Fixed | Empty placeholder files (`confirm-dialog.tsx`, `price-breakdown.tsx`, `brand/src/types.ts`, `defaults.ts`, `seeds/visitke.ts`) and components replaced by the case workspace (`requirement-form.tsx`, `document-uploader.tsx`, `public-footer.tsx`) | Deleted |
| ✅ Fixed | `.gitignore` ended with a rule that ignored `.env.example` and two rules run together | Repaired |
| Low | `apps/web/src/components/public-nav.tsx` is no longer used | Delete it |
| Low | Flutterwave webhook is a stub that only logs | Leave unrouted until a second provider is actually needed |



