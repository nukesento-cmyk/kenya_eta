# eTAhelp

eTAhelp helps travelers to Kenya prepare their eTA application correctly before they submit it on the official government portal. Travelers answer a guided questionnaire, upload their documents, pay eTAhelp's service fee and track their case. Businesses (tour operators, agencies, recruiters) will later manage cases for many travelers from one account.

> eTAhelp is not the government. We never issue authorizations, promise approval, or collect government fees. The traveler always submits on the official portal, and eTAhelp case status is never the official application status.

Where the product is going: [ROADMAP.md](./ROADMAP.md).

## Repository layout

```text
kenya_eta/
├── apps/
│   ├── web/              Next.js 16 app: marketing site, traveler, business and admin areas, API routes
│   ├── mobile/           Expo app (scaffold only — Phase 4)
│   └── app/              Python/FastAPI service (empty placeholder — later)
├── packages/
│   ├── db/               Drizzle schema, seed scripts
│   ├── validation/       Zod schemas, requirements engine, answer validation
│   ├── brand/            Brand configs (etahelp, kenyaeta) and domain mapping
│   └── payments/         Payment gateway interface + Paystack implementation
├── supabase/
│   ├── config.toml       Local Supabase stack (use this one)
│   ├── migrations/       ← the live migrations folder (Drizzle writes here)
│   └── seed.sql          Private `documents` storage bucket + storage policies
└── .github/workflows/ci.yml
```

## Stack

| Layer | Choice |
| --- | --- |
| Web | Next.js 16 (App Router, `cacheComponents`), React 19, Tailwind 4, shadcn/ui |
| Data | Supabase Postgres 17, Drizzle ORM (owns the schema and migrations) |
| Auth and files | Supabase Auth, private Supabase Storage bucket |
| Payments | Paystack (KES, amounts in integer minor units) |
| Validation | Zod, shared through `@etahelp/validation` |
| Tests | Vitest, Playwright |
| Tooling | pnpm 9 workspaces, Turborepo, GitHub Actions |

## Quick start (local)

**Prerequisites:** Node 20, pnpm 9.15, Docker (for the local Supabase stack).

```bash
# 1. Install
pnpm install

# 2. Start local Supabase (Postgres on 54322, API on 54321, Studio on 54323)
pnpm exec supabase start

# 3. Create the schema, the auth→profile trigger and the storage bucket.
#    WARNING: wipes the local database.
pnpm exec supabase db reset

# 4. Seed brands, service catalog, requirements and prices
export DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
pnpm db:seed:all

# 5. Configure the web app (see below), then run it
pnpm dev:web            # http://localhost:3000
```

Sign up, create a case, answer the questions, upload documents, and the **Pay** button on the case page becomes active.

### Demo accounts (local only)

After step 5 (`apps/web/.env.local` must have `SUPABASE_SERVICE_ROLE_KEY`), create one account per role:

```bash
pnpm db:seed:users
```

| Role | Email | Password | Can |
| --- | --- | --- | --- |
| Admin | `admin@example.com` | `eTAhelp-local-2026` | Everything in `/admin` |
| Reviewer | `reviewer@example.com` | `eTAhelp-local-2026` | Review cases, open documents, request corrections |
| Support | `support@example.com` | `eTAhelp-local-2026` | Read cases and answers, message travelers; no documents or payments |
| Finance | `finance@example.com` | `eTAhelp-local-2026` | Payments page and refunds; no answers or documents |
| Traveler | `traveler@example.com` | `eTAhelp-local-2026` | The traveler side: cases, payments, account |

- Staff accounts need a 6-digit authenticator code for `/admin`, every sign-in. Locally you don't need a phone: sign in, open `/admin`, then get the code with
  ```bash
  pnpm staff-code admin@example.com
  ```
  and type it in (on the first visit, on the setup page; after that, on the verification page). Codes change every 30 seconds. If you'd rather use an app, scan the QR code or type the key shown under it into Google Authenticator, 1Password, Authy etc.
- `staff-code` reads the secret from your local database and refuses to run against anything else. There's deliberately no way to switch the code off, locally or in production.
- Running the command again resets these passwords and roles; it never touches other accounts.
- The script refuses to run unless Supabase and `DATABASE_URL` point at this machine. These passwords are public: never create these accounts on staging or production.
- Emails to these addresses land in Mailpit (http://127.0.0.1:54324) when `SMTP_URL` is set.

To use the staff area at `/admin`, sign up with your own email first, then give yourself a role:

```bash
pnpm --filter @etahelp/db db:grant-staff you@example.com admin
```

The first time you open `/admin` you'll be asked to set up an authenticator app (Google Authenticator, 1Password, Authy…); after that, every sign-in asks for a 6-digit code. This is required for all staff and can't be switched off.

After the first admin exists, manage staff from **Staff** in the staff area instead (add by email, change role, remove, reset a lost authenticator). The command line still works; use `none` to revoke.

### What each role can do

| | Admin | Reviewer | Support | Finance |
| --- | :-: | :-: | :-: | :-: |
| Case queue, status, timeline, payment status | ✓ | ✓ | ✓ | ✓ |
| Questionnaire answers (passport details) | ✓ | ✓ | ✓ | |
| Uploaded documents | ✓ | ✓ | | |
| Read messages and internal notes | ✓ | ✓ | ✓ | ✓ |
| Message travelers, write internal notes | ✓ | ✓ | ✓ | |
| Review: assign, request corrections, approve, close | ✓ | ✓ | | |
| Cancel cases | ✓ | | | |
| Assign cases to any reviewer | ✓ | | | |
| Payments page and totals | ✓ | | | ✓ |
| Refunds | ✓ | | | ✓ |
| Staff page: add, remove, change roles, reset authenticators | ✓ | | | |
| Appearance page: site colours | ✓ | | | |
| Email addresses page | ✓ | | | |
| System status | ✓ | | | |
| Audit log | ✓ | | | |
| Organisations page: business customers, members, cases | ✓ | | ✓ | |
| Pause or restore an organisation | ✓ | | | |

The rules live in one place, `apps/web/src/lib/permissions.ts`; menus, pages and server actions all ask it. Each staff member sees their own list on the Overview page. Admins can't change their own role, and there is always at least one admin. Documents also need the authenticator-checked session at the storage level (`0008_documents_require_mfa.sql`), not just in the app. Travelers only ever see their own cases.

### Environment variables

Put these in `apps/web/.env.local`. `.env*` files are git-ignored; never commit them.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection used by Drizzle (server only). Hosted: Supabase's **transaction pooler** (port 6543) |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase API URL (`http://127.0.0.1:54321` locally) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase publishable/anon key (`supabase status` prints it) |
| `NEXT_PUBLIC_SITE_URL` | yes | Base URL used in auth emails (`http://localhost:3000`) |
| `PAYSTACK_SECRET_KEY` | for payments | Paystack **test** secret key (`sk_test_…`). Server only. The webhook refuses all requests if unset |
| `ACTIVE_BRAND_SLUG` | no | `etahelp` (default) or `kenyaeta` |
| `SMTP_URL` | no | Where emails are sent. Locally `smtp://127.0.0.1:54325`, then read them at http://127.0.0.1:54324. Unset = emails are printed to the server console |
| `EMAIL_FROM` | no | Sender, e.g. `eTAhelp <help@yourdomain.com>` |
| `STAFF_NOTIFY_EMAIL` | no | Team inbox for traveler activity on cases nobody is assigned to (default; admins can change it) |
| `SUPPORT_EMAIL` | no | Support address shown across the site (default; falls back to the brand's) |
| `PRIVACY_EMAIL` | no | Data-protection contact in the Privacy Notice (default; falls back to the support address) |
| `CONTACT_INBOX_EMAIL` | no | Where contact-form messages go (default; falls back to the support address) |
| `BLOG_GITHUB_TOKEN`, `BLOG_GITHUB_REPO`, `BLOG_GITHUB_BASE` | no | Let **Start in GitHub** on Staff → Blog open a pull request with a new post's starting file (see `docs/blog-writing.md`) |
| `SUPABASE_SERVICE_ROLE_KEY` | for retention / upload cleanup | Server-only key that bypasses RLS. `supabase status` prints it. Never prefix with `NEXT_PUBLIC_` |
| `CRON_SECRET` | for scheduled jobs | Random string; the Netlify scheduled functions send it to `/api/cron/*` (on Netlify, give it the Functions scope) |
| `APP_ENV` | hosted | `production` or `staging`. Tells System status which rules apply (e.g. a Paystack test key is fine on staging only) |
| `DOCUMENT_RETENTION_DAYS` | no | Days after a case closes before its documents and answers are deleted (default 30) |
| `ABANDONED_CASE_RETENTION_DAYS` | no | Days of inactivity before an unpaid draft's data is deleted (default 90) |
| `NEXT_PUBLIC_SENTRY_DSN` | production | Sentry project address. Unset = error monitoring off (normal for local development) |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | no | `production`, `staging`… shown on each Sentry error |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | no | Build-time only: upload source maps so Sentry shows readable stack traces. Keep the token secret |
| `FLUTTERWAVE_SECRET_HASH` | no | Only for the Flutterwave webhook stub |

The Paystack secret key and the database URL must never be imported into a client component.

## Common tasks

| Task | Command |
| --- | --- |
| Run web app | `pnpm dev:web` |
| Typecheck everything | `pnpm typecheck` |
| Run tests | `pnpm test` |
| Change the schema | Edit `packages/db/src/schema.ts`, then `pnpm --filter @etahelp/db db:generate` |
| Hand-written SQL (triggers, functions) | `pnpm --filter @etahelp/db exec drizzle-kit generate --custom --name=<name>` and fill in the empty file |
| Apply new migrations locally | `pnpm exec supabase migration up` |
| Change a case's sections or their order | Edit `apps/web/src/lib/workflow/config.ts` (one entry per service tier). Sections list question ids; questions no section names still appear, under "Other details" or "Supporting documents" |
| Change the eTA questionnaire | Add a new version in `packages/db/src/requirements/kenya-eta.ts` and list it in `seed-requirements.ts`, then `pnpm --filter @etahelp/db db:seed:requirements`. Never edit a published version: existing cases keep the one they started with |
| Create the local demo accounts | `pnpm db:seed:users` |
| Current authenticator code for a local staff account | `pnpm staff-code <email>` |
| Grant or revoke staff access | `pnpm --filter @etahelp/db db:grant-staff <email> <admin\|reviewer\|support\|finance\|none>` |
| End-to-end browser test | `pnpm --filter web test:e2e` (local stack running and seeded; see below) |
| Browse the database | `pnpm --filter @etahelp/db db:studio` or Supabase Studio on :54323 |

Pick one way of applying migrations and keep using it. Supabase and Drizzle track applied migrations in different tables, so mixing them makes both lose track.

## Payments

```text
Case page "Pay" → /cases/[id]/checkout → createOrderAndCheckout()
   └─ server checks ownership, answers complete, not already paid
   └─ price read from price_versions (never from the browser)
   └─ order row + case → awaiting_payment, then Paystack initialize → redirect
Paystack → POST /api/webhooks/paystack
   └─ HMAC-SHA512 signature check (fails closed)
   └─ one transaction: payment row (unique per Paystack event) → order paid → case in_progress
```

Refunds (staff with `payments.refund`, i.e. admin or finance):

```text
Staff case page "Refund the full service fee" → requestRefund()
   └─ refunds row (pending) written first, then Paystack POST /refund
Paystack → refund.pending / processing / needs-attention / processed / failed webhooks
   └─ matched to the order by transaction reference; status only moves forward
   └─ processed → order refunded, traveler emailed
```

The callback/receipt page only *displays* status. The webhook is the only thing that marks an order paid.

### Testing payments locally

Paystack can't reach `localhost`. Either expose it with a tunnel (e.g. `cloudflared tunnel --url http://localhost:3000`) and set the webhook URL in the Paystack test dashboard, or fake signed webhooks:

```bash
cd apps/web
node --env-file=.env.local scripts/send-test-webhook.mjs <order-reference> <amountMinor> [eventId]
```

Send the same `eventId` twice to test duplicate delivery. Send a wrong amount to test mismatch handling. Neither should mark the order paid twice or fulfil a wrong amount.

### End-to-end test

`apps/web/e2e/account.spec.ts` covers downloading your data and deleting your account. `apps/web/e2e/traveler-journey.spec.ts` drives two real browser sessions, a traveler and a staff reviewer, through the whole loop: sign up → case → answers and passport upload → pay → correction → resubmit → approve → official-portal handoff → close. It also checks that a second traveler can't open the case.

```bash
pnpm --filter web add -D @playwright/test && pnpm --filter web exec playwright install chromium   # once
pnpm exec supabase db reset && pnpm db:seed:all
pnpm --filter web test:e2e
```

The payment step stops at Paystack's hosted page (card entry is Paystack's job) and confirms the payment with a signed test webhook. It's skipped unless `PAYSTACK_SECRET_KEY` is a `sk_test_` key.

## Operations

- **System status** (`/admin/system`, admins): checks configuration (Paystack key mode, Supabase keys, email, scheduled jobs, Sentry, legal sign-off) and operations (database, questionnaire, prices, stuck or failed emails, refunds and duplicate payments needing attention). Look here first when something seems off, and before every release.
- **Health check** (`/api/health`): 200 when the app and database answer, 503 otherwise. Point an uptime monitor at it.

- [Environments and releasing](docs/runbooks/environments.md): local, CI, staging, production
- [Backups and restore](docs/runbooks/backup-and-restore.md), including what to do if documents are lost
- [Decisions](docs/decisions/), e.g. why documents aren't virus-scanned yet

### Email addresses

Every address the site shows or sends to has a default in `apps/web/.env.local`
(`SUPPORT_EMAIL`, `PRIVACY_EMAIL`, `CONTACT_INBOX_EMAIL`, `STAFF_NOTIFY_EMAIL`).
Admins can replace any of them on **Staff → Email addresses** (`/admin/emails`);
clearing a field there goes back to the `.env` value, and every change is in
the audit log. The sender (`EMAIL_FROM`) stays in `.env` only, because the email
provider must verify it. Travelers and staff change their own sign-in email
under **Settings**; it takes effect once they click the confirmation link.

### Blog

Posts are MDX files in `apps/web/content/blog/{traveler,business}`. The rules
(answer box, TL;DR, one common-mistake callout, categories, links) are checked
by `pnpm --filter web test` and again at build time. Writers get the **Writer**
role (Staff page) to preview drafts; they publish through pull requests. See
`docs/blog-writing.md`.

### eTAhelp Business

Anyone signed in can create a business account at **/org** and becomes its
owner. Owners invite people by email (owner or member). A person can be in
several organisations and switches between them at the top of the Business
pages (`/org/new` creates another). Cases can be assigned to a member, who then
gets the case's emails; owners can export the case list as CSV (`/org/export`:
cases and charges, no passport details). Members start cases for travelers one at a time or by CSV import
(`/org/cases/import`, template on that page), and see every case of the
organisation with its stage on `/org` and `/org/cases`.

Before an organisation's case can be paid, the traveler checks the details and
confirms from an emailed link (`/confirm/<token>`, no account needed). The
confirmation is tied to the answers it was given on; if anything changes, the
traveler is asked again. Earlier, while the case is being prepared, members
can also send the traveler a link to upload their own documents
(`/upload/<token>`, same file checks as any upload). Each case is paid separately at the standard price;
the receipt is made out to the organisation.

**Pricing and invoices.** Volume discounts apply automatically by how many
cases an organisation pays for (or invoices) in a calendar month, Kenya time;
admins set the tiers on **Organisations** (defaults: 10% from case 10, 15% from
25, 20% from 50). Admins can turn on **monthly invoicing** for an organisation,
with a credit limit: "Pay" becomes "Add to invoice", and the case goes to our
team at once. `/api/cron/issue-invoices` (daily) issues last month's invoices on
the 1st, due in 14 days, and emails them; members pay by Paystack from
`/org/billing/invoices/<id>` (the webhook marks it paid), or finance records a
bank transfer. While an invoice is overdue or the limit is reached, cases are
paid up front.

Staff see organisations under **Organisations** and can pause one (members keep
read access but can't start, import or pay for cases, or invite). Code:
`features/org/` (billing in `billing.ts`), `lib/org/` (pure, unit-tested),
migrations `0013`–`0015`.

## Conventions

- **Money** is an integer in minor units plus an explicit currency (`250000` + `KES` = KES 2,500.00).
- **Authorization lives on the server.** Every service function takes the user id and checks ownership. UI checks are only for display.
- **Case status changes** are validated on the server and recorded in `case_events`.
- **Every table has Row Level Security.** The browser's Supabase key must never be able to read app data. A new table needs `ALTER TABLE public.<name> ENABLE ROW LEVEL SECURITY;` in a migration; check with `pnpm --filter @etahelp/db db:check-rls`.
- **Documents** are stored in the private `documents` bucket under `<caseId>/…` and served through short-lived signed URLs.
- **Uploads are checked on the server** by their first bytes and real size; the browser's claimed type is ignored.
- **Personal data expires.** Documents and answers are deleted after the retention period (see `features/documents/retention.ts`); financial records are kept.
- **Travelers control their data.** `/account` lets them download everything (`features/account/export.ts`) or delete their account (`features/account/delete.ts`). Both reuse `purgeCasePersonalData`, so retention and deletion remove exactly the same things. New tables holding personal data must be added to both.
- **Emails go through the outbox.** Use `enqueueEmail` + `sendOutboxEmail` (`features/notifications/outbox.ts`), never `sendEmail` directly, so failures are retried. Keep personal data out of email bodies.
- **Text stays readable.** Secondary text uses `text-[var(--color-muted-fg)]`; `--color-muted` is only for backgrounds and borders (a test fails if it's used for text). Admins change colours on **Appearance** (`/admin/appearance`); combinations below 4.5:1 contrast can't be saved.
- **Error reports carry no personal data.** `src/lib/sentry-scrub.ts` strips users, cookies, headers, bodies, query strings and emails; don't add `Sentry.setUser`, session replay or `extra` data with answers.
- **Don't log** passport data, document contents or full webhook payloads.

## CI

`.github/workflows/ci.yml` runs on pushes and PRs to `main` when the app, packages, migrations or lockfile change: typecheck, unit tests and a production build, plus the end-to-end browser test against a fresh local Supabase. Add the repository secret `PAYSTACK_TEST_SECRET_KEY` (a `sk_test_` key) for the end-to-end job.


 Generate the admin code by  pnpm staff-code admin@example.com