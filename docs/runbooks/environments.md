# Runbook: Environments (local, CI, staging, production)

| | Local | CI | Staging | Production |
| --- | --- | --- | --- | --- |
| App | `pnpm dev:web` | GitHub Actions, production build | Vercel, `staging` branch | Vercel, `main` |
| Database | `supabase start` (Docker) | `supabase start` in the job | **Separate** Supabase project | Supabase project (Pro plan) |
| Paystack | Test key | Test key (secret `PAYSTACK_TEST_SECRET_KEY`) | Test key | **Live** key |
| Email | Mailpit (http://127.0.0.1:54324) | none | Real provider, test sender | Real provider |
| Sentry | off (no DSN) | off | `NEXT_PUBLIC_SENTRY_ENVIRONMENT=staging` | `production` |
| Data | Throwaway | Throwaway | Fake data only, never real travelers | Real |

**Rule:** staging never connects to production's database, storage, Paystack live keys or email lists, and never holds real traveler data.

## Set up staging (once)

1. **Supabase:** create a second project, e.g. `etahelp-staging`, in the same region as production. Turn on TOTP under Authentication → Multi-Factor.
2. **Schema:** from your machine, apply the migrations to it:
   ```bash
   pnpm exec supabase link --project-ref <staging-ref>
   pnpm exec supabase db push
   DATABASE_URL=<staging connection string> pnpm db:seed:all
   DATABASE_URL=<staging connection string> pnpm --filter @etahelp/db db:check-rls
   ```
   The `documents` bucket and its storage policies come from `supabase/seed.sql`, which `db push` doesn't run. On a hosted project, paste that file into the SQL editor and run it once.
3. **Vercel:** create a `staging` branch. In Project → Settings → Environment Variables, add the staging values for the **Preview** environment, scoped to the `staging` branch. That's every variable in the README table, with staging's Supabase keys, a Paystack **test** key, and `NEXT_PUBLIC_SENTRY_ENVIRONMENT=staging`.
4. **Paystack:** in the test dashboard, set the webhook URL to `https://<staging domain>/api/webhooks/paystack`.
5. **Staff:** sign up on staging and grant yourself a role with `db:grant-staff` (with staging's `DATABASE_URL`).

## Releasing

1. Merge to `staging`. CI must be green: typecheck, unit tests, build, end-to-end.
2. Apply new migrations to staging (`supabase db push` against staging), then smoke-test: sign up, create a case, pay with a test card, approve as staff.
3. Merge `staging` → `main`. Apply the same migrations to production **before** the new code needs them, then deploy.
4. Open **System status** (`/admin/system`) on the environment you just released and fix anything it flags.
5. Watch Sentry for the first hour.

## Scheduled jobs

`vercel.json` runs two jobs, both authenticated with `CRON_SECRET`:

| Job | Schedule | Does |
| --- | --- | --- |
| `/api/cron/send-emails` | every 10 minutes | Retries emails that failed to send (1 min, 5 min, 30 min, 2 h, 6 h, then gives up) |
| `/api/cron/purge-documents` | daily, 00:15 UTC | Retention: deletes expired documents and answers, and outbox emails older than 30 days (90 if failed) |

Vercel's **Hobby plan only allows daily jobs** and rejects the deployment otherwise; production needs the Pro plan (or change the email job to daily, so retries wait up to a day). Vercel only runs jobs on production deployments, so on staging trigger them by hand with `curl -H "Authorization: Bearer $CRON_SECRET" https://<staging domain>/api/cron/send-emails`.

To see stuck emails: `select kind, status, attempts, last_error, next_attempt_at from email_outbox where status <> 'sent' order by created_at desc;`

Never run `supabase db reset` against a hosted project; it deletes everything. Forward migrations only.
