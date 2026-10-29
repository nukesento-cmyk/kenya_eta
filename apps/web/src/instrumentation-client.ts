import * as Sentry from "@sentry/nextjs";
import { sentryBaseOptions } from "@/lib/sentry-scrub";

// Browser errors. Deliberately NO session replay or feedback widget: replay
// would record screens showing passport details and uploaded documents.
Sentry.init({
  ...sentryBaseOptions,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
