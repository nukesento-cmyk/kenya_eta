import type { Metadata } from "next";
import { getActiveBrand } from "@/lib/brand-resolver";
import Link from "next/link";

// Private or account pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { config } = getActiveBrand();
  return (
    <div className="min-h-screen flex flex-col">
      <header>
        <div className="max-w-6xl mx-auto px-4 py-4">
          <Link href="/" className="flex items-center gap-2">
            <img src={config.logoUrl} alt={config.displayName} className="h-8" />
            <span className="font-semibold text-lg">{config.displayName}</span>
          </Link>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}