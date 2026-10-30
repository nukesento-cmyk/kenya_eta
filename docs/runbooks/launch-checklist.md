# Runbook: Launch checklist

Everything still standing between the current build and real travelers paying
real money, in the order it's easiest to do. The code side is done; almost all
of this is accounts, settings and sign-offs. Tick items off in a copy of this
file or in your task tracker.

**Who:** *You* = founder/operator · *Accountant* · *Adviser* = data-protection / legal adviser.

## 1. Code and CI — *You*

- [ ] Push the repository to GitHub.
- [ ] Add the repository secret `PAYSTACK_TEST_SECRET_KEY` (a Paystack **test** key) so CI's end-to-end job can run.
- [ ] CI is green on `main`: typecheck, unit tests, build, end-to-end.
- [ ] Delete the unused `apps/web/src/components/public-nav.tsx`.

## 2. Staging — *You*

Follow `docs/runbooks/environments.md` → "Set up staging".

- [ ] Staging Supabase project created, TOTP turned on, migrations pushed (up to `0010_app_settings`), `supabase/seed.sql` run for the documents bucket, `db:check-rls` passes.
- [ ] Vercel `staging` branch with its own environment variables (Paystack **test** key).
- [ ] Run the end-to-end tests against staging (`E2E_BASE_URL=https://<staging domain>`), then do the smoke test by hand: sign up, create a case, pay with a test card, review as staff, refund.

## 3. Production infrastructure — *You*

- [ ] **Supabase** production project on the **Pro** plan (daily backups), TOTP on, migrations pushed, `seed.sql` run, `db:check-rls` passes.
- [ ] Supabase **Auth → URL configuration**: Site URL is your `https://` domain; redirect URLs include `https://<domain>/callback`. Without this, email-change links don't work.
- [ ] Supabase **Auth → SMTP**: use your own email provider. Supabase's built-in sender is heavily rate-limited and isn't meant for production.
- [ ] **Restore drill** done once (`docs/runbooks/backup-and-restore.md`).
- [ ] **Vercel Pro** (the email-retry job runs every 10 minutes; Hobby only allows daily jobs).
- [ ] Production environment variables: everything in the README table, especially `NEXT_PUBLIC_SITE_URL` (https), `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_URL`, `EMAIL_FROM`.
- [ ] **Sentry** project created (EU region if offered), `NEXT_PUBLIC_SENTRY_DSN` set.
- [ ] **Uptime monitor** pointed at `https://<domain>/api/health`.

## 4. Email — *You*

- [ ] Choose a provider (e.g. Postmark, Resend, Amazon SES) and verify your sending domain: **SPF, DKIM and DMARC** records.
- [ ] Set `EMAIL_FROM` to an address on that domain, and `SMTP_URL`.
- [ ] Set the site's addresses, either in `.env` (`SUPPORT_EMAIL`, `PRIVACY_EMAIL`, `CONTACT_INBOX_EMAIL`, `STAFF_NOTIFY_EMAIL`) or on **Staff → Email addresses**. Make sure each inbox actually exists and someone reads it.
- [ ] Send yourself a contact-form message and a case notification on production; check they arrive and aren't in spam.

## 5. Payments — *You, Accountant*

- [ ] Paystack **live** key approved for the Kenyan business entity; M-Pesa enabled if you want it.
- [ ] Paystack live webhook URL set to `https://<domain>/api/webhooks/paystack`.
- [ ] Prices in `price_versions` are the ones you intend to charge (and match the brand's displayed prices).
- [ ] *Accountant:* do receipts have to be issued through **KRA eTIMS**, and does **VAT** apply? If yes, that has to be built before taking live payments (see ROADMAP).
- [ ] One real low-value payment and refund on production, then check the receipt, the Payments page and Paystack's dashboard agree.

## 6. Legal and data protection — *Adviser*

- [ ] Sign-off on the Privacy Notice, Terms of Service, Refund & cancellation policy and Cookie notice. Then set `LEGAL_STATUS = "final"` in `apps/web/src/lib/legal.ts` (this removes the "Draft" banner), and bump `LEGAL_VERSION` if any wording changed.
- [ ] Confirm the questionnaire against the current official eTA form (gender, occupation, travel history?).
- [ ] Confirm the retention periods (30 days after a case closes, 90 days for abandoned drafts).
- [ ] Confirm eTAhelp isn't in a sector that must register with the ODPC before launch.
- [ ] Review the promises on **Pricing → Business & bulk** and **About → Business partnerships** (volume pricing, single point of contact); remove anything you can't yet offer.

## 7. Content and brand — *You*

- [ ] Brand details in `packages/brand/src/seeds/etahelp.ts`: legal entity, full company address, support phone (optional), prices, meta description.
- [ ] Logo and favicon are final.
- [ ] Read every public page once on a phone and on a computer.

## 8. People and access — *You*

- [ ] **Never** run `db:seed:users` on staging or production; demo accounts are local only.
- [ ] Sign up on production, grant yourself admin with `db:grant-staff`, set up your authenticator.
- [ ] Add a **second admin**, so nobody is locked out if one phone is lost.
- [ ] Give reviewers, support and finance the narrowest role that fits.

## 9. Go-live check — *You*

- [ ] **Staff → System status** on production shows no problems.
- [ ] The first few real travelers complete paid cases end to end (the roadmap's exit criteria).
- [ ] Watch Sentry and the email outbox for the first week:
  `select kind, status, attempts, last_error from email_outbox where status <> 'sent' order by created_at desc;`
