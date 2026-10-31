import { runCronRoute } from "../lib/cron";

// Daily, 05:30 UTC (08:30 Nairobi): issues last month's business invoices; idempotent, so a missed day catches up.
export default async () => {
  await runCronRoute("issue-invoices");
};

// Netlify reads the schedule from here (cron syntax, UTC).
export const config = { schedule: "30 5 * * *" };
