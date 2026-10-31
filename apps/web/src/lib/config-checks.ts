/**
 * Checks of the app's configuration, from environment variables only.
 * Pure (no I/O), so it's unit-tested and safe to show to admins: it reports
 * whether something is set and sensible, never the value.
 */
export type CheckStatus = "ok" | "warn" | "fail";

export interface Check {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

type Env = Record<string, string | undefined>;

export function checkConfig(env: Env, opts: { legalStatus: "draft" | "final" }): Check[] {
  // APP_ENV ("production" or "staging", set in the hosting dashboard) decides;
  // without it, any production build counts as production.
  const production = env.APP_ENV ? env.APP_ENV === "production" : env.NODE_ENV === "production";
  const checks: Check[] = [];
  const add = (id: string, label: string, status: CheckStatus, detail: string) =>
    checks.push({ id, label, status, detail });

  // Payments
  const key = env.PAYSTACK_SECRET_KEY ?? "";
  if (!key) add("paystack", "Paystack", "fail", "PAYSTACK_SECRET_KEY isn't set. Payments and the payment webhook are switched off.");
  else if (key.startsWith("sk_live_")) add("paystack", "Paystack", "ok", "Live key: real payments.");
  else if (key.startsWith("sk_test_"))
    add("paystack", "Paystack", production ? "fail" : "ok",
      production ? "Test key in production: nobody can actually pay." : "Test key: no real money moves.");
  else add("paystack", "Paystack", "fail", "PAYSTACK_SECRET_KEY doesn't look like a Paystack secret key (sk_test_… or sk_live_…).");

  // Supabase
  add("supabase", "Supabase connection",
    env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? "ok" : "fail",
    env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      ? "URL and publishable key are set."
      : "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing: nobody can sign in.");
  add("service-role", "Server admin key",
    env.SUPABASE_SERVICE_ROLE_KEY ? "ok" : "fail",
    env.SUPABASE_SERVICE_ROLE_KEY
      ? "Set (needed for account deletion, document clean-up and staff authenticator resets)."
      : "SUPABASE_SERVICE_ROLE_KEY isn't set: account deletion, document clean-up and authenticator resets will fail.");

  // Database
  const dbUrl = env.DATABASE_URL ?? "";
  if (!dbUrl) add("database", "Database connection", "fail", "DATABASE_URL isn't set.");
  else if (production && !/:6543\//.test(dbUrl))
    add("database", "Database connection", "warn",
      "DATABASE_URL doesn't use Supabase's transaction pooler (port 6543). Serverless hosting opens one connection per instance and can run out.");
  else add("database", "Database connection", "ok", /:6543\//.test(dbUrl) ? "Through Supabase's transaction pooler." : "Direct connection (fine locally).");

  // Site address
  const site = env.NEXT_PUBLIC_SITE_URL ?? "";
  if (!site) add("site-url", "Site address", production ? "fail" : "warn", "NEXT_PUBLIC_SITE_URL isn't set: links in emails will point at localhost.");
  else if (production && !site.startsWith("https://")) add("site-url", "Site address", "fail", `Links in emails use ${site}, which isn't https.`);
  else if (production && /localhost|127\.0\.0\.1/.test(site)) add("site-url", "Site address", "fail", "Links in emails point at localhost.");
  else add("site-url", "Site address", "ok", `Links in emails use ${site}.`);

  // Email
  if (!env.SMTP_URL) add("email", "Email sending", production ? "fail" : "warn", "SMTP_URL isn't set: emails are only printed to the server log, not sent.");
  else if (!env.EMAIL_FROM) add("email", "Email sending", "warn", "SMTP_URL is set but EMAIL_FROM isn't: emails come from no-reply@localhost and may be rejected.");
  else add("email", "Email sending", "ok", "SMTP and a sender address are set.");
  add("staff-inbox", "Team inbox", env.STAFF_NOTIFY_EMAIL ? "ok" : "warn",
    env.STAFF_NOTIFY_EMAIL ? "Unassigned case activity goes to the team inbox." : "STAFF_NOTIFY_EMAIL isn't set: activity on unassigned cases emails nobody.");

  // Scheduled jobs
  add("cron", "Scheduled jobs", env.CRON_SECRET ? "ok" : production ? "fail" : "warn",
    env.CRON_SECRET
      ? "CRON_SECRET is set (email retries, document clean-up)."
      : "CRON_SECRET isn't set: email retries and the daily document clean-up refuse to run.");

  // Monitoring
  add("sentry", "Error monitoring", env.NEXT_PUBLIC_SENTRY_DSN ? "ok" : production ? "warn" : "ok",
    env.NEXT_PUBLIC_SENTRY_DSN ? "Errors are reported to Sentry." : production
      ? "NEXT_PUBLIC_SENTRY_DSN isn't set: you won't hear about errors."
      : "Off in development (normal).");

  // Legal
  add("legal", "Terms and Privacy Notice", opts.legalStatus === "final" ? "ok" : production ? "warn" : "ok",
    opts.legalStatus === "final"
      ? "Signed off."
      : "Still marked draft (LEGAL_STATUS in lib/legal.ts). Get the adviser's sign-off before launch.");

  return checks;
}
