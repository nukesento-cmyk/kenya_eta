"use client";

import { ErrorScreen } from "@/components/error-screen";

// Public pages: keeps the site header, replaces only the page.
export default function MarketingError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} />;
}
