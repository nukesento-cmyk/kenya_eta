# Runbook: Environments (local, CI, staging, production)

| | Local | CI | Staging | Production |
| --- | --- | --- | --- | --- |
| App | `pnpm dev:web` | GitHub Actions, production build | Netlify, `staging` branch deploy | Netlify, `main` (production deploy) |
| Database | `supabase start` (Docker) | `supabase start` in the job | **Separate** Supabase project | Supabase project (Pro plan) |
| Paystack | Test key | Test key (secret `PAYSTACK_TEST_SECRET_KEY`) | Test key | **Live** key |
| Email | Mailpit (http://127.0.0.1:54324) | none | Real provider, test sender | Real provider |
| Sentry | off (no DSN) | off | `NEXT_PUBLIC_SENTRY_ENVIRONMENT=staging` | `production` |
| `APP_ENV` | unset | unset | `staging` | `production` |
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
3. **Netlify:** see "Set up Netlify" below. Create a `staging` branch and turn on branch deploys for it. Give every variable a separate value for the `staging` branch: staging's Supabase keys and pooler URL, a Paystack **test** key, `APP_ENV=staging` and `NEXT_PUBLIC_SENTRY_ENVIRONMENT=staging`.
4. **Paystack:** in the test dashboard, set the webhook URL to `https://<staging domain>/api/webhooks/paystack`.
5. **Staff:** sign up on staging and grant yourself a role with `db:grant-staff` (with staging's `DATABASE_URL`).

## Set up Netlify (once)

1. **Pick regions together.** Every page makes several database queries, so the app's server functions should run next to the database. Netlify runs them in US East (Ohio, `cmh`) unless you choose another region, and choosing needs the **Pro** plan (Cloud compute → Functions → Region; then redeploy). Either put the Supabase projects in the matching AWS region, or pay for Pro and pick the Netlify region next to Supabase (e.g. `fra` for Supabase in Frankfurt, `eu-central-1`). Decide before creating the Supabase projects: a project's region can't be changed later.
2. **Create the site:** Add new project → Import from GitHub → this repository.
   - Base directory: leave **empty** (the repository root, so pnpm installs the whole workspace).
   - Package directory: `apps/web`. Netlify then reads `apps/web/netlify.toml`, which sets the build command, publish folder, Node version and the scheduled jobs.
   - Production branch: `main`. Under Branches and deploy contexts, add `staging` as a branch deploy.
3. **Environment variables** (Project configuration → Environment variables), every one in the README table:
   - Set them in the **UI**, not in `netlify.toml`: the app reads them at run time, and variables in the file only reach the build.
   - Scopes: **All scopes** (at least Builds, Functions and Runtime). `CRON_SECRET` especially needs Functions, or the scheduled jobs can't call the app.
   - Values per deploy context: **Production** for `main`; a branch-specific value for `staging`; Deploy Previews get staging values or none at all (never production keys).
   - `DATABASE_URL`: Supabase's **transaction pooler** string (Connect → Connection string → Transaction pooler, port **6543**), not the direct connection: every Netlify function instance opens its own connection. The app turns off prepared statements on that port by itself.
   - `NEXT_PUBLIC_SITE_URL`: the site's `https://` address for that environment. `NEXT_PUBLIC_*` values are built into the pages, so redeploy after changing one.
   - `APP_ENV`: `production` or `staging`. System status uses it to tell a test Paystack key on staging (fine) from one on production (a problem).
4. **Domain:** Domain management → add your domain, then set the DNS records Netlify shows. HTTPS is issued automatically. Then update Supabase's Auth URL configuration, the Paystack webhook and `NEXT_PUBLIC_SITE_URL` to the final domain.
5. **Deploy**, open `/api/health` (should say `ok`) and **Staff → System status**.

## Releasing

1. Merge to `staging`. CI must be green: typecheck, unit tests, build, end-to-end.
2. Apply new migrations to staging (`supabase db push` against staging), then smoke-test: sign up, create a case, pay with a test card, approve as staff.
3. Merge `staging` → `main`. Apply the same migrations to production **before** the new code needs them, then deploy.
4. Open **System status** (`/admin/system`) on the environment you just released and fix anything it flags.
5. Watch Sentry for the first hour.

## Scheduled jobs

Netlify scheduled functions in `apps/web/netlify/functions/` call the app's `/api/cron/*` routes with `CRON_SECRET`; the work itself happens in the app. The schedule is in each file (UTC):

| Job | Schedule | Does |
| --- | --- | --- |
| `cron-send-emails` → `/api/cron/send-emails` | every 10 minutes | Retries emails that failed to send (1 min, 5 min, 30 min, 2 h, 6 h, then gives up) |
| `cron-purge-documents` → `/api/cron/purge-documents` | daily, 00:15 UTC | Retention: deletes expired documents and answers, and outbox emails older than 30 days (90 if failed) |
| `cron-issue-invoices` → `/api/cron/issue-invoices` | daily, 05:30 UTC | eTAhelp Business: issues last month's invoices on the 1st (daily, so a missed run catches up) |

Scheduled functions work on every Netlify plan, get **30 seconds**, and run **only on the published production deploy**. On staging, run one from Netlify (Logs & metrics → Functions → the function → **Run now**) or call the route yourself: `curl -H "Authorization: Bearer $CRON_SECRET" https://<staging domain>/api/cron/send-emails`. A failed run shows as an error in that function's log.

To see stuck emails: `select kind, status, attempts, last_error, next_attempt_at from email_outbox where status <> 'sent' order by created_at desc;`

Never run `supabase db reset` against a hosted project; it deletes everything. Forward migrations only.
