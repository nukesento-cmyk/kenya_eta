import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";

const NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/cases", label: "My cases" },
  { href: "/cases/new", label: "New case" },
];

export function DashboardSidebar({ email }: { email: string }) {
  const { config } = getActiveBrand();
  return (
    <aside className="w-60 shrink-0 border-r border-[var(--color-muted)] min-h-screen p-4 flex flex-col">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <img src={config.logoUrl} alt={config.displayName} className="h-8" />
        <span className="font-semibold">{config.displayName}</span>
      </Link>
      <nav className="flex-1 space-y-1">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block px-3 py-2 rounded-md text-sm hover:bg-[var(--color-muted)]"
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="mt-6 text-xs text-[var(--color-muted)] break-all">
        {email}
      </div>
      <form action="/sign-out" method="post" className="mt-2">
        <button className="text-xs underline text-[var(--color-muted)]">
          Sign out
        </button>
      </form>
    </aside>
  );
}