import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";

export async function PublicHeader() {
  const { config } = await getActiveBrand();

  return (
    <header className="border-b border-[var(--color-muted)]">
      <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <img src={config.logoUrl} alt={config.displayName} className="h-8" />
          <span className="font-semibold text-lg">{config.displayName}</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/how-it-works" className="hover:opacity-70">
            How it works
          </Link>
          <Link href="/pricing" className="hover:opacity-70">
            Pricing
          </Link>
          <Link href="/about" className="hover:opacity-70">
            About
          </Link>
          <Link
            href="/sign-in"
            className="px-3 py-1.5 rounded-md border border-[var(--color-primary)]"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="px-3 py-1.5 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)]"
          >
            Get started
          </Link>
        </nav>
      </div>
    </header>
  );
}