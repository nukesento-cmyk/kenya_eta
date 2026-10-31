/**
 * Shared by the scheduled functions in ../functions: each one calls its
 * /api/cron/* route on the live site, with the same CRON_SECRET the route
 * checks. The job itself stays in the Next.js app, where it can use the
 * database code; this file only rings the bell.
 *
 * Scheduled functions run only on the published production deploy, and get
 * 30 seconds. URL (the site's main address) is set by Netlify; CRON_SECRET
 * must be set in the Netlify UI with the Functions scope.
 */
export async function runCronRoute(name: string) {
  const base = process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error(`[netlify-cron/${name}] URL or CRON_SECRET is not set; nothing ran`);
    return;
  }
  const res = await fetch(`${base.replace(/\/$/, "")}/api/cron/${name}`, {
    headers: { authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(28_000),
  });
  const body = (await res.text()).slice(0, 500);
  if (!res.ok) {
    // Thrown, so the run shows as failed in Netlify's function log.
    throw new Error(`[netlify-cron/${name}] HTTP ${res.status}: ${body}`);
  }
  console.info(`[netlify-cron/${name}] ${body}`);
}
