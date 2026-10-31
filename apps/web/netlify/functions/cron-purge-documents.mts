import { runCronRoute } from "../lib/cron";

// Daily, 00:15 UTC (03:15 Nairobi): retention clean-up of documents, answers and old outbox emails.
export default async () => {
  await runCronRoute("purge-documents");
};

// Netlify reads the schedule from here (cron syntax, UTC).
export const config = { schedule: "15 0 * * *" };
