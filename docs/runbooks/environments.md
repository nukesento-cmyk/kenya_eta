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
4. Watch Sentry for the first hour.

Never run `supabase db reset` against a hosted project; it deletes everything. Forward migrations only.
