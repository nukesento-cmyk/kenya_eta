import { runCronRoute } from "../lib/cron";

// Every 10 minutes: retries emails that failed to send.
export default async () => {
  await runCronRoute("send-emails");
};

// Netlify reads the schedule from here (cron syntax, UTC).
export const config = { schedule: "*/10 * * * *" };
