# eTAhelp: to-do

Everything left between today's build and real travelers paying real money, then what comes after.
Work top to bottom: each section unblocks the next. Details for most items are in
`docs/runbooks/launch-checklist.md`; the "why" is in `ROADMAP.md`.

**Who:** *You* = founder/operator · *Accountant* · *Adviser* = data-protection / legal adviser · *Claude* = code changes.

_Last updated: 30 Oct 2026_

---

## 1. Today, on your laptop (about 15 minutes) — *You*

- [ ] **Delete `apps/web/src/lib/brands/kenya.ts`.** It's a leftover fragment that isn't valid TypeScript, so `pnpm typecheck` and CI fail until it's gone. (Social links now come from `.env` / the brand seed.)
- [ ] Delete the temporary copy `case-page.tsx` in the project root.
- [ ] Delete the temporary copies folder `_deep` in the project root (made so Claude could read deep files).
- [ ] Apply the latest database changes:
  ```
  pnpm exec supabase migration up                    # writer role, blog assignments, eTAhelp Business (0011–0015)
  pnpm --filter @etahelp/db db:seed:requirements     # questionnaire version 3 (no fee amount)
  ```
- [ ] If you haven't yet, add the email address lines to `apps/web/.env.local` (`SUPPORT_EMAIL`, `PRIVACY_EMAIL`, `CONTACT_INBOX_EMAIL`, `STAFF_NOTIFY_EMAIL`) and restart Supabase (`pnpm exec supabase stop && pnpm exec supabase start`) so email-change links work locally.
- [ ] Put your real social links in `.env.local` (`NEXT_PUBLIC_SOCIAL_*`); empty ones are simply hidden.
- [ ] Run everything once and fix anything red:
  ```
  pnpm typecheck
  pnpm --filter web test
  pnpm --filter @etahelp/db test
  E2E_BROWSER_CHANNEL=chrome pnpm --filter web test:e2e --workers=1
  ```
- [ ] Commit and push (this also publishes the blog posts you published locally).

## 2. GitHub and CI — *You*

- [ ] Add the repository secret **`PAYSTACK_TEST_SECRET_KEY`** (a Paystack `sk_test_…` key): Settings → Secrets and variables → Actions. Without it the end-to-end job fails on purpose.
- [ ] CI is green on `main` (typecheck, unit tests, build, end-to-end with the database security check).
- [ ] Before anyone else gets access: move the repository to a free GitHub **organisation**; admins get Write, writers get Read and work from forks (`docs/blog-writing.md`).
- [ ] Optional: delete `.github/CODEOWNERS`; GitHub ignores it on the free plan for private repositories.
- [ ] Optional, to publish blog posts from the live staff page: create a fine-grained token (Contents + Pull requests: read and write) and set `BLOG_GITHUB_TOKEN`, `BLOG_GITHUB_REPO`, `BLOG_GITHUB_BASE` in Netlify. Without it, publish by merging `draft: false`.

## 3. Staging — *You*

Follow `docs/runbooks/environments.md` → "Set up staging" and "Set up Netlify".

- [ ] **Regions decided before creating Supabase projects:** Netlify functions run in US East (Ohio) unless you're on Netlify **Pro** and pick another; put Supabase in the matching region, or go Pro and pick the Netlify region next to Supabase.

- [ ] Staging Supabase project: TOTP on, migrations pushed (up to `0015_business_billing`), `supabase/seed.sql` run, `db:seed:requirements` run, `db:check-rls` passes.
- [ ] Netlify site set up (`docs/runbooks/environments.md` → "Set up Netlify"): package directory `apps/web`, `staging` branch deploys, staging values for every variable (Paystack **test** key, pooler `DATABASE_URL`, `APP_ENV=staging`).
- [ ] End-to-end tests against staging (`E2E_BASE_URL=https://<staging domain>`).
- [ ] Smoke test by hand on a phone and a computer: sign up → create a case → pay with a test card → review as staff → request a correction → approve → hand off → refund.

## 4. Production infrastructure — *You*

- [ ] **Supabase Pro** project (daily backups), TOTP on, migrations pushed, seeds run, `db:check-rls` passes.
- [ ] Supabase Auth → URL configuration: Site URL is your `https://` domain; redirect URLs include `https://<domain>/callback`.
- [ ] Supabase Auth → SMTP: your own email provider (see section 5).
- [ ] **Restore drill** done once (`docs/runbooks/backup-and-restore.md`).
- [ ] Netlify production deploy from `main`, custom domain added (HTTPS is automatic). The three scheduled jobs show under Functions and run on any plan; check `cron-send-emails` has run without errors.
- [ ] Delete `vercel.json` once the Netlify site works (Netlify ignores it).
- [ ] Production environment variables from the README table, especially `NEXT_PUBLIC_SITE_URL`, `APP_ENV=production`, `DATABASE_URL` (transaction pooler, port 6543), `CRON_SECRET` (Functions scope), `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_URL`, `EMAIL_FROM`.
- [ ] **Sentry** project (EU region if offered); set `NEXT_PUBLIC_SENTRY_DSN`.
- [ ] **Uptime monitor** on `https://<domain>/api/health`.

## 5. Email — *You*

- [ ] Choose a provider (Postmark, Resend, Amazon SES…) and verify the sending domain: **SPF, DKIM, DMARC**.
- [ ] Set `EMAIL_FROM` and `SMTP_URL`.
- [ ] Set the site's addresses (in `.env` or **Staff → Email addresses**); make sure each inbox exists and someone reads it.
- [ ] On production, send a contact-form message and a case notification to yourself; check they arrive and aren't in spam.

## 6. Payments — *You, Accountant*

- [ ] *Accountant:* must receipts go through **KRA eTIMS**, and does **VAT** apply? If yes, tell Claude: it has to be built before live payments (section 11).
- [ ] Paystack **live** key approved for the Kenyan business entity; M-Pesa enabled if wanted.
- [ ] Paystack live webhook: `https://<domain>/api/webhooks/paystack`.
- [ ] Prices in `price_versions` are the ones you mean to charge and match the prices shown on the site.
- [ ] One real low-value payment and refund on production; the receipt, the Payments page and Paystack's dashboard agree.

## 7. Legal and data protection — *Adviser*

- [ ] Sign-off on the Privacy Notice, Terms of Service, Refund & cancellation policy and Cookie notice; then set `LEGAL_STATUS = "final"` in `apps/web/src/lib/legal.ts` (removes the "Draft" banner) and bump `LEGAL_VERSION` if wording changed.
- [ ] Confirm the questionnaire against the current official eTA form (gender, occupation, travel history?).
- [ ] Confirm retention periods (30 days after a case closes, 90 days for abandoned drafts).
- [ ] Confirm eTAhelp isn't in a sector that must register with the ODPC before launch (decided: register after launch under the small-organisation exemption, before crossing KES 5m turnover or 10 employees).
- [ ] Review the promises on **Pricing → Business & bulk** and **About → Business partnerships**; remove anything not yet offered.
- [ ] eTAhelp Business: review the traveler confirmation page wording (`/confirm/…`) and the new draft sections: Privacy Notice → "If an organisation applies for you" (and its two table rows) and Terms → "Business accounts". In particular, confirm the roles: the organisation is responsible for collecting travelers' details lawfully, eTAhelp is controller for its own processing, and the traveler's confirmation is the consent.

## 8. Content and brand — *You*

- [ ] Brand details in `packages/brand/src/seeds/etahelp.ts`: legal entity, company address, support phone (optional), prices, meta description.
- [ ] Final logo and favicon; real photos for the home page slots in `apps/web/public/home/`.
- [ ] Read every public page once on a phone and on a computer.
- [ ] Re-check the blog posts against their sources shortly before launch (official rules change), then keep the "Checked" dates current.

## 9. People and access — *You*

- [ ] **Never** run `db:seed:users` on staging or production; demo accounts are local only.
- [ ] Sign up on production, grant yourself admin (`db:grant-staff`), set up your authenticator.
- [ ] Add a **second admin**, so a lost phone can't lock everyone out.
- [ ] Give reviewers, support, finance and writers the narrowest role that fits.

## 10. Go live — *You*

- [ ] **Staff → System status** on production shows no problems.
- [ ] The first few real travelers complete paid cases end to end.
- [ ] For the first week, watch Sentry and the email outbox:
  `select kind, status, attempts, last_error from email_outbox where status <> 'sent' order by created_at desc;`

---

## 11. Product backlog (code) — *Claude, when you decide*

Before launch, only if needed:
- [ ] **eTIMS receipts**, if the accountant says so: send each paid order to eTIMS from the Paystack webhook and print the eTIMS invoice number on the receipt.
- [ ] Anything the adviser changes in the questionnaire → a new questionnaire version.

After launch, when there's evidence for it:
- [ ] Give the three service tiers genuinely different questions and sections (needs your decision on how they differ).
- [ ] Partial refunds (today: full refunds only).
- [ ] Set the volume pricing tiers you want (Staff → Organisations; defaults are placeholders: 10% from case 10, 15% from 25, 20% from 50).
- [ ] Before turning on invoicing for anyone: bank details to give for transfers, and the accountant's view on invoices (eTIMS, VAT) — see section 6.
- [ ] eTAhelp Business, next: credit notes for issued invoices, payment reminders, eTIMS invoices if required.
- [ ] Partner and referral network: referral codes, commissions, partner statements.
- [ ] More blog posts through **Staff → Blog** assignments.
- [ ] Mobile app (Expo scaffold in `apps/mobile`) and document checks (`apps/app`), only where they clearly help.
- [ ] Antivirus scanning for uploads (self-hosted ClamAV) once staff download documents or volume grows (`docs/decisions/0001-document-malware-scanning.md`).
- [ ] Update the product vision document: payments are Paystack, not Stripe.
