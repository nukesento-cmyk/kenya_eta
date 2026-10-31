"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/org", label: "Overview" },
  { href: "/org/cases", label: "Cases" },
  { href: "/org/team", label: "Team" },
  { href: "/org/billing", label: "Billing" },
];

/** The organisation's sections, under its name. */
export function OrgTabs() {
  const pathname = usePathname();
  const active = (href: string) => (href === "/org" ? pathname === "/org" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Organisation" className="-mx-1 flex gap-1 overflow-x-auto border-b border-[var(--app-line)] pb-px">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={active(t.href) ? "page" : undefined}
          className={`shrink-0 rounded-t-lg px-3.5 py-2.5 text-sm transition-colors ${
            active(t.href)
              ? "border-b-2 border-[var(--color-primary)] font-medium text-[var(--color-primary)]"
              : "text-[var(--color-muted-fg)] hover:text-[var(--color-fg)]"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
