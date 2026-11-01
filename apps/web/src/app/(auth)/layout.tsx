import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicHeader } from "@/components/public-header";

// Private or account pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Same shell as the marketing pages (site header; the footer comes from the
// root layout), so signing in feels like part of the site, not a separate app.
function HeaderPlaceholder() {
  return <div aria-hidden="true" className="sticky top-0 z-40 h-[4.5rem] sm:h-20 print:hidden" />;
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<HeaderPlaceholder />}>
        <PublicHeader />
      </Suspense>
      <main className="flex-1">{children}</main>
    </div>
  );
}
