import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Blog posts are read from content/blog at run time too (draft previews,
  // sitemap), so ship them with the server code.
  outputFileTracingIncludes: {
    "/**": ["./content/blog/**/*"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Error monitoring. Runtime setup lives in src/instrumentation*.ts and
// src/sentry.*.config.ts; personal-data scrubbing in src/lib/sentry-scrub.ts.
// The values below only enable uploading source maps at build time (readable
// stack traces); without them the build still works.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
