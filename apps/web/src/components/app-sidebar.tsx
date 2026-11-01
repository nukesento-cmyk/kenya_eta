"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Briefcase, Building, FilePlus, FolderOpen, LayoutDashboard, MessageSquare, Settings } from "lucide-react";
import { SIDE_NAV_ICON, SideNavBrand, SideNavFooter, sideNavItemClass } from "./side-nav";

const SERVICES = [
  { code: "guided_self_service", label: "Guided Self-Service" },
  { code: "assisted_preparation", label: "Assisted" },
  { code: "complex_coordination", label: "Complex Case" },
];

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/cases/new", label: "Create Case", icon: FilePlus, children: true },
  { href: "/cases", label: "My Cases", icon: FolderOpen },
  { href: "/messages", label: "Support & Messages", icon: MessageSquare },
  { href: "/org", label: "Business", icon: Building },
  { href: "/account", label: "Settings", icon: Settings },
];

/** The traveler area's main navigation. */
export function AppSidebar({
  email,
  isStaff,
  brandName,
  logoUrl,
  onNavigate,
}: {
  email: string;
  isStaff: boolean;
  brandName: string;
  logoUrl: string | null;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const isActive = (href: string) =>
    href === "/cases"
      ? pathname === "/cases" || /^\/cases\/[0-9a-f-]{36}/.test(pathname)
      : href === "/org"
        ? pathname === "/org" || pathname.startsWith("/org/")
        : pathname === href;

  return (
    <div className="flex h-full flex-col">
      <SideNavBrand href="/dashboard" logoUrl={logoUrl} name={brandName} onClick={onNavigate} />

      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-1">
          {NAV.map(({ href, label, icon: Icon, children }) => {
            const active = isActive(href);
            return (
              <li key={href}>
                <Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                  className={sideNavItemClass(active)}>
                  <Icon aria-hidden="true" className={SIDE_NAV_ICON} strokeWidth={1.75} />
                  {label}
                </Link>
                {children && (
                  <ul className="ml-[1.375rem] mt-1 space-y-0.5 border-l border-[var(--app-line)] pl-3">
                    {SERVICES.map((s) => {
                      const sub = pathname === "/cases/new" && params.get("service") === s.code;
                      return (
                        <li key={s.code}>
                          <Link
                            href={`/cases/new?service=${s.code}`}
                            onClick={onNavigate}
                            className={`block rounded-md px-3 py-1.5 text-[13px] transition-colors duration-200 ${
                              sub
                                ? "font-medium text-[var(--color-primary)]"
                                : "text-[var(--color-muted-fg)] hover:text-[var(--color-fg)]"
                            }`}
                          >
                            {s.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
          {isStaff && (
            <li className="pt-4">
              <Link href="/admin" onClick={onNavigate} className={sideNavItemClass(false)}>
                <Briefcase aria-hidden="true" className={SIDE_NAV_ICON} strokeWidth={1.75} />
                Staff area
              </Link>
            </li>
          )}
        </ul>
      </nav>

      <SideNavFooter email={email} />
    </div>
  );
}
