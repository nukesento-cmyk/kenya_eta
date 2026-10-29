import * as Sentry from "@sentry/nextjs";
import { sentryBaseOptions } from "@/lib/sentry-scrub";

// Node.js server: pages, server actions, route handlers (incl. webhooks, cron).
Sentry.init({
  ...sentryBaseOptions,
});
