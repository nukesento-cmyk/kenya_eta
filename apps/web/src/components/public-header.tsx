import { Suspense } from "react";
import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";
import { AccountNav, AccountNavFallback } from "./account-nav";

export function PublicHeader() {
  const { config } = getActiveBrand();

  return (
    <header className="border-b border-[var(--color-muted)]">
      <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <img src={config.logoUrl} alt={config.displayName} className="h-8" />
          <span className="font-semibold text-lg">{config.displayName}</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-6 text-sm">
          <Link href="/how-it-works" className="hover:opacity-70">
            How it works
          </Link>
          <Link href="/pricing" className="hover:opacity-70">
            Pricing
          </Link>
          <Link href="/about" className="hover:opacity-70">
            About
          </Link>
          {/* Depends on who's signed in; the rest of the header stays static. */}
          <Suspense fallback={<AccountNavFallback />}>
            <AccountNav />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
