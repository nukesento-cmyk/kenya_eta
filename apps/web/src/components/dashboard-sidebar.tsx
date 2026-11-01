import Link from "next/link";
import { Briefcase, FolderOpen, LayoutDashboard, Settings } from "lucide-react";
import { getActiveBrand } from "@/lib/brand-resolver";
import { getSiteLogoUrl } from "@/features/settings/logo";
import {
  SIDE_NAV_ICON,
  SIDE_NAV_STATIC_PANEL,
  SideNavBrand,
  SideNavFooter,
  sideNavItemClass,
} from "./side-nav";

// Used by the business area (/org). Same look as every other side navigation.
const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/cases", label: "My Cases", icon: FolderOpen },
  { href: "/account", label: "Settings", icon: Settings },
];

export async function DashboardSidebar({
  email,
  isStaff = false,
}: {
  email: string;
  /** Shows a link to the staff area. Display only: /admin checks access itself. */
  isStaff?: boolean;
}) {
  const { config } = getActiveBrand();
  const logoUrl = await getSiteLogoUrl();
  return (
    <aside className={SIDE_NAV_STATIC_PANEL}>
      <SideNavBrand href="/dashboard" logoUrl={logoUrl} name={config.displayName} />
      <nav aria-label="Account" className="flex-1">
        <ul className="space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className={sideNavItemClass(false)}>
                <Icon aria-hidden="true" className={SIDE_NAV_ICON} strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          ))}
          {isStaff && (
            <li className="pt-4">
              <Link href="/admin" className={sideNavItemClass(false)}>
                <Briefcase aria-hidden="true" className={SIDE_NAV_ICON} strokeWidth={1.75} />
                Staff area
              </Link>
            </li>
          )}
        </ul>
      </nav>
      <SideNavFooter email={email} />
    </aside>
  );
}
