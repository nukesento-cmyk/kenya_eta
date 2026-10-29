import * as Sentry from "@sentry/nextjs";
import { sentryBaseOptions } from "@/lib/sentry-scrub";

// Edge runtime (the proxy in src/proxy.ts).
Sentry.init({
  ...sentryBaseOptions,
});
