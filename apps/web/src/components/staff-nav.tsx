"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, AtSign, Banknote, Brush, Building, Contact, FolderOpen, LayoutDashboard, Newspaper, ScrollText, UserRound } from "lucide-react";
import { SIDE_NAV_ICON, sideNavItemClass } from "./side-nav";

// Icons are picked here because components can't be passed from the server.
const ICONS = {
  overview: LayoutDashboard,
  cases: FolderOpen,
  payments: Banknote,
  organizations: Building,
  staff: Contact,
  appearance: Brush,
  emails: AtSign,
  audit: ScrollText,
  system: Activity,
  blog: Newspaper,
  own: UserRound,
} as const;

export type StaffNavIcon = keyof typeof ICONS;

/** Staff menu links, with the current page highlighted. */
export function StaffNav({
  items,
  own,
}: {
  items: { href: string; label: string; icon: StaffNavIcon }[];
  /** Link to the staff member's own traveler cases. */
  own: { href: string; label: string };
}) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
  const Own = ICONS.own;
  return (
    <nav aria-label="Staff" className="flex-1">
      <ul className="space-y-1">
        {items.map((n) => {
          const active = isActive(n.href);
          const Icon = ICONS[n.icon];
          return (
            <li key={n.href}>
              <Link href={n.href} aria-current={active ? "page" : undefined} className={sideNavItemClass(active)}>
                <Icon aria-hidden="true" className={SIDE_NAV_ICON} strokeWidth={1.75} />
                {n.label}
              </Link>
            </li>
          );
        })}
        <li className="pt-4">
          <Link href={own.href} className={sideNavItemClass(false)}>
            <Own aria-hidden="true" className={SIDE_NAV_ICON} strokeWidth={1.75} />
            {own.label}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
