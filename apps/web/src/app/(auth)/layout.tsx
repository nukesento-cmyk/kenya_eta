import { getActiveBrand } from "@/lib/brand-resolver";
import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { config } = getActiveBrand();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--color-muted)]">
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