# eTAhelp Roadmap

Phases are ordered by dependency, not by calendar date. A phase is finished when its workflows are tested end to end, not when the code exists. The next phase starts only when there is evidence (paying customers, partner interest) that justifies it.

Status key: ✅ done · 🟡 in progress · ⬜ not started

## Where we are

The traveler flow and the staff operations loop work end to end in a real browser (`apps/web/e2e/traveler-journey.spec.ts` passes): sign-up → case → upload → Paystack checkout → webhook → paid → correction → approval → portal handoff → close, with staff two-factor sign-in. What's left in Phase 3 is running the failure scenarios by hand.

---

## Phase 3: Prove the payment loop 🟡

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
| 🟡 | Run the five payment scenarios | 1 is automated in the browser test; 4 and 5 can be run with `scripts/send-test-webhook.mjs`; 2 and 3 need Paystack's test checkout |

**Exit criteria:** each scenario behaves correctly in the test environment:

1. ✅ Successful payment → order `paid`, case `in_progress`, receipt shown (browser test, confirmed by signed webhook).
2. Failed card → order stays `pending`, case not advanced.
3. Checkout abandoned → nothing paid; the traveler can retry.
4. Same webhook delivered twice → one payment row, no double fulfilment.
5. Amount mismatch → payment recorded as `failed`, `payment_amount_mismatch` event, order not paid.

---

## Next: Launch readiness for individual travelers ⬜

**Goal:** real travelers can safely pay real money.

**Product**
- ✅ Staff review queue in `/admin`: queue tabs, assign to me, document viewing, request corrections, move cases through `under_review` → `ready_for_handoff` → `handed_off` → `completed`, cancel with reason. All rules in `features/cases/workflow.ts`.
- ✅ Case messages and correction requests (plus staff-only internal notes).
- ✅ Email notifications (`features/notifications/case-notifications.ts`) for payment, correction requests, messages, handoff, completion and cancellation. Emails carry no personal data, only a sign-in link.
- Retry for failed emails (an outbox table); today a failed send is logged and dropped.
- Choose a production email provider, verify the sending domain (SPF/DKIM), set `SMTP_URL` and `EMAIL_FROM`.
- ✅ Handoff screen pointing to the official portal (etakenya.go.ke), where the traveler confirms they submitted.
- Receipts that show the eTAhelp fee separately from government fees.
- ✅ Full refunds from the staff case page (`features/refunds/service.ts`): Paystack refund API, `refunds` table, `refund.*` webhooks reconciled by transaction reference, traveler email when processed. Refunds started in the Paystack dashboard are picked up too. Partial refunds aren't supported yet.

**Platform**
- ✅ Session refresh (`apps/web/src/proxy.ts`) for Supabase auth, so sessions don't silently expire.
- ✅ Row Level Security on every public table (`0004_enable_rls.sql`), tested with an anonymous visitor and two unrelated travelers. `pnpm --filter @etahelp/db db:check-rls` fails if a table is missing it — add it to CI once CI has a database.
- ✅ Central permission checks (`lib/permissions.ts`, `staff_members` table with admin / reviewer / support / finance roles) replace the `STAFF_EMAILS` allow-list.
- ✅ Two-factor sign-in for staff (authenticator app, TOTP). Every staff page and action requires it; first visit walks through setup. Enable TOTP in the hosted Supabase project before launch.
- ✅ Uploads are checked by their actual content (PDF/PNG/JPEG file signatures) and real size, not the browser's claim; rejected files are deleted. No new uploads once a case is locked.
- ✅ Retention: a daily job (`/api/cron/purge-documents`, Vercel Cron) deletes documents and clears answers 30 days after a case closes, or after 90 days for abandoned unpaid drafts. Orders, payments and refunds are kept. Periods set by `DOCUMENT_RETENTION_DAYS` / `ABANDONED_CASE_RETENTION_DAYS`; confirm them with your data-protection adviser.
- ✅ Decided: launch without antivirus scanning, relying on the content checks, short-lived links and retention above; add a self-hosted ClamAV worker when staff need to download documents, volume grows, or documents go to another system. See `docs/decisions/0001-document-malware-scanning.md`.
- ✅ Error monitoring with Sentry (`src/instrumentation*.ts`, `src/lib/sentry-scrub.ts`): server, browser and edge errors; no session replay; user identity, cookies, headers, request bodies, query strings and email addresses are stripped before sending. Create the Sentry project (EU data region if available) and set `NEXT_PUBLIC_SENTRY_DSN` in production.
- 🟡 Backups: plan and restore procedure written (`docs/runbooks/backup-and-restore.md`). Supabase backups don't cover uploaded files; decided not to back those up separately (short-lived, re-uploadable). **To do:** production on the Supabase Pro plan, and run the first restore drill before launch.
- ✅ Playwright end-to-end test (`apps/web/e2e/traveler-journey.spec.ts`): sign-up → case → upload → pay → correction → approve → handoff → close, plus a cross-traveler access check. Runs locally and in CI (`.github/workflows/ci.yml` starts Supabase, seeds it and runs the test against a production build). Needs the repository secret `PAYSTACK_TEST_SECRET_KEY`.
- ✅ Questionnaire labels linked to their inputs (screen readers, WCAG 2.2 AA) and validation errors shown when submitting.
- 🟡 Staging: setup and release steps written (`docs/runbooks/environments.md`). **To do:** create the staging Supabase project, Vercel `staging` branch and its environment variables.

**Business and compliance**
- Paystack live-key approval for the Kenyan business entity; M-Pesa enabled if wanted.
- Kenya Data Protection Act / ODPC review with a qualified adviser: privacy notice, lawful basis, cross-border transfers, breach response.
- Terms of service and refund policy that match what the product actually does.

**Exit criteria:** the launch acceptance checklist in the product vision is met, and a handful of real travelers have completed paid cases end to end.

---

## Later: eTAhelp Business ⬜

**Goal:** organizations manage many travelers' cases from one account.

- Organization sign-up, team invites, owner/member roles (`organizations`, `organization_members`).
- Cases created on behalf of employees, guests or clients, with explicit traveler consent.
- Organization dashboard: workload, outstanding actions, authorized exports.
- Bulk import that validates every row and reports partial failures.
- Business pricing (`business_plans`), monthly invoices and consolidated reporting.
- Validate with real travel agencies, recruiters and companies **before** building beyond a minimal version.

## Later: Partner and referral network ⬜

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
| Medium | The repository isn't under git | `git init`, commit, push to GitHub so CI actually runs |
| Medium | Two migration folders: `packages/db/drizzle/` (stale) and `supabase/migrations/` (live) | Delete `packages/db/drizzle/` |
| Medium | Two Supabase configs (`supabase/` and `apps/web/supabase/`) on the same ports | Delete `apps/web/supabase/` |
| ✅ Fixed (CI) | The CI `api` job targeted `apps/api` (empty route files) | Removed the job; delete the empty `apps/api/` folder when convenient |
| ✅ Fixed | `db:seed:all` didn't seed prices | Prices added to the script |
| ✅ Fixed | Cases were created with the assistance tier as the questionnaire code, so case creation failed and no price matched | Cases now store their tier (`cases.service_catalog_id`) separately from the questionnaire |
| Low | Vision doc still says Stripe in the architecture and security sections | Update to Paystack |
| Low | Empty placeholder files (`confirm-dialog.tsx`, `price-breakdown.tsx`, `brand/src/types.ts`, `defaults.ts`, `seeds/visitke.ts`) | Implement or delete |
| Low | Flutterwave webhook is a stub that only logs | Leave unrouted until a second provider is actually needed |
