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
│   ├── app/              Python/FastAPI service (empty placeholder — later)
│   └── api/              Empty placeholder files (see ROADMAP known issues)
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
| Tests | Vitest (Playwright planned) |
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

To use the staff area at `/admin`, sign up with your own email first, then give yourself a role:

```bash
pnpm --filter @etahelp/db db:grant-staff you@example.com admin
```

The first time you open `/admin` you'll be asked to set up an authenticator app (Google Authenticator, 1Password, Authy…); after that, every sign-in asks for a 6-digit code. This is required for all staff and can't be switched off.

Roles: `admin` (everything), `reviewer` (review cases and open documents), `support` (messages, no documents), `finance` (payments). Use `none` to revoke.

### Environment variables

Put these in `apps/web/.env.local`. `.env*` files are git-ignored; never commit them.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection used by Drizzle (server only) |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase API URL (`http://127.0.0.1:54321` locally) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase publishable/anon key (`supabase status` prints it) |
| `NEXT_PUBLIC_SITE_URL` | yes | Base URL used in auth emails (`http://localhost:3000`) |
| `PAYSTACK_SECRET_KEY` | for payments | Paystack **test** secret key (`sk_test_…`). Server only. The webhook refuses all requests if unset |
| `ACTIVE_BRAND_SLUG` | no | `etahelp` (default) or `kenyaeta` |
| `SMTP_URL` | no | Where emails are sent. Locally `smtp://127.0.0.1:54325`, then read them at http://127.0.0.1:54324. Unset = emails are printed to the server console |
| `EMAIL_FROM` | no | Sender, e.g. `eTAhelp <help@yourdomain.com>` |
| `STAFF_NOTIFY_EMAIL` | no | Team inbox for traveler activity on cases nobody is assigned to |
| `SUPABASE_SERVICE_ROLE_KEY` | for retention / upload cleanup | Server-only key that bypasses RLS. `supabase status` prints it. Never prefix with `NEXT_PUBLIC_` |
| `CRON_SECRET` | for retention | Random string; Vercel Cron sends it to `/api/cron/purge-documents` |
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

`apps/web/e2e/traveler-journey.spec.ts` drives two real browser sessions, a traveler and a staff reviewer, through the whole loop: sign up → case → answers and passport upload → pay → correction → resubmit → approve → official-portal handoff → close. It also checks that a second traveler can't open the case.

```bash
pnpm --filter web add -D @playwright/test && pnpm --filter web exec playwright install chromium   # once
pnpm exec supabase db reset && pnpm db:seed:all
pnpm --filter web test:e2e
```

The payment step stops at Paystack's hosted page (card entry is Paystack's job) and confirms the payment with a signed test webhook. It's skipped unless `PAYSTACK_SECRET_KEY` is a `sk_test_` key.

## Operations

- [Environments and releasing](docs/runbooks/environments.md): local, CI, staging, production
- [Backups and restore](docs/runbooks/backup-and-restore.md), including what to do if documents are lost
- [Decisions](docs/decisions/), e.g. why documents aren't virus-scanned yet

## Conventions

- **Money** is an integer in minor units plus an explicit currency (`250000` + `KES` = KES 2,500.00).
- **Authorization lives on the server.** Every service function takes the user id and checks ownership. UI checks are only for display.
- **Case status changes** are validated on the server and recorded in `case_events`.
- **Every table has Row Level Security.** The browser's Supabase key must never be able to read app data. A new table needs `ALTER TABLE public.<name> ENABLE ROW LEVEL SECURITY;` in a migration; check with `pnpm --filter @etahelp/db db:check-rls`.
- **Documents** are stored in the private `documents` bucket under `<caseId>/…` and served through short-lived signed URLs.
- **Uploads are checked on the server** by their first bytes and real size; the browser's claimed type is ignored.
- **Personal data expires.** Documents and answers are deleted after the retention period (see `features/documents/retention.ts`); financial records are kept.
- **Error reports carry no personal data.** `src/lib/sentry-scrub.ts` strips users, cookies, headers, bodies, query strings and emails; don't add `Sentry.setUser`, session replay or `extra` data with answers.
- **Don't log** passport data, document contents or full webhook payloads.

## CI

`.github/workflows/ci.yml` runs on pushes and PRs to `main` when the app, packages, migrations or lockfile change: typecheck, unit tests and a production build, plus the end-to-end browser test against a fresh local Supabase. Add the repository secret `PAYSTACK_TEST_SECRET_KEY` (a `sk_test_` key) for the end-to-end job.
