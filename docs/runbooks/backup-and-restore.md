# Runbook: Backups and restore

**Use when:** setting up production, doing the quarterly restore drill, or recovering from data loss or a bad migration.

## What is backed up, and what isn't

| Data | Where it lives | Backed up by | Notes |
| --- | --- | --- | --- |
| Cases, answers, orders, payments, refunds, messages, audit log, profiles | Supabase Postgres | Supabase daily backups (Pro plan: 7 days) | The free plan has **no** automatic backups |
| Uploaded documents (passport scans) | Supabase Storage, `documents` bucket | **Nothing** | Supabase database backups don't include Storage files |
| Auth users | Supabase Postgres (`auth` schema) | Same daily backups | |
| Payment truth | Paystack | Paystack | Paystack's dashboard is the reference if our records are lost |

**Decision for launch:** documents aren't backed up separately. They're short-lived by design (deleted 30 days after a case closes), and a traveler can upload again. If documents are lost, affected open cases are moved to "awaiting customer" with a request to re-upload (below). Revisit if volume grows or business customers rely on stored documents.

## Production setup (once)

1. Put the production Supabase project on the **Pro plan** or higher, which adds daily backups kept for 7 days.
2. Consider **Point-in-Time Recovery** (add-on, from about $100/month for 7 days; needs at least the Small compute add-on) once real payments flow. It restores to any second instead of to last night. Enabling it replaces daily backups.
3. Note the region and the backup schedule here: `________`.

## Restore drill (every quarter, and before launch)

Rehearse on a **copy**, never on production.

1. Supabase dashboard → production project → **Database → Backups**. Confirm a backup from the last 24 hours exists.
2. Use **Duplicate project** (or restore into the staging project) from that backup.
3. Point a local checkout at the copy (`DATABASE_URL` and the Supabase keys) and run:
   ```bash
   pnpm --filter @etahelp/db db:check-rls
   psql "$DATABASE_URL" -c "select count(*) from cases; select count(*) from payments; select max(created_at) from case_events;"
   ```
4. Sign in as a staff user, open a recent case and check it looks right.
5. Write down how long it took and anything that surprised you. Delete the copy afterwards, because it contains real personal data.

## Recovering production

**Before anything:** announce maintenance. Restoring takes the project offline, and the time scales with database size. Stop the scheduled jobs so the retention job doesn't run mid-restore: in Netlify, delete the production `CRON_SECRET` value and redeploy (the jobs then refuse to run). Put it back and redeploy afterwards.

1. Find the last good moment, from Sentry errors, `case_events` and `audit_logs`.
2. Dashboard → **Database → Backups** (or **Point in Time**) → pick the backup just before that moment → confirm.
3. After it finishes:
   - Run `pnpm --filter @etahelp/db db:check-rls`.
   - **Reconcile payments.** Paystack payments made after the backup point aren't in the restored database. Export transactions for that window from the Paystack dashboard, and resend each one with the signed webhook (or mark them by hand) so the orders show as paid.
   - **Reconcile refunds** the same way.
   - Travelers who signed up after the backup point need to sign up again.
4. Resume the cron and announce recovery.

## If documents are lost

Storage isn't covered by backups, so:

1. List affected open cases: `select id from cases where status in ('in_progress','under_review','awaiting_customer')`.
2. For each, request a correction ("Please upload your passport scan again") from the staff case page. That emails the traveler and reopens the form.
3. Closed cases need nothing; their documents were due for deletion anyway.

## Optional: your own off-site copy

For an extra copy outside Supabase (e.g. before a risky migration):

```bash
pnpm exec supabase db dump --db-url "$PROD_DATABASE_URL" -f backup.sql
```

The dump contains passport data. Encrypt it before storing (e.g. `age` or `gpg`), keep it somewhere access-controlled, and delete it when you no longer need it.
