"use client";

import { ErrorScreen } from "@/components/error-screen";

// Errors on sign-in pages and anywhere without a closer error screen.
export default function RootError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main>
      <ErrorScreen {...props} showBrand />
    </main>
  );
}
