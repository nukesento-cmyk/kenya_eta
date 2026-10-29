import { Suspense } from "react";
import { connection } from "next/server";
import { requireStaffWithRole } from "@/lib/auth";
import { getActiveBrand } from "@/lib/brand-resolver";
import { ROLE_LABELS, roleHas, type Permission } from "@/lib/permissions";
import { StaffNav, type StaffNavIcon } from "@/components/staff-nav";
import { SIDE_NAV_STATIC_PANEL, SideNavBrand, SideNavFooter } from "@/components/side-nav";

// Each link only appears for roles that can use the page; the pages check
// the permission again themselves.
const NAV: { href: string; label: string; icon: StaffNavIcon; permission: Permission }[] = [
  { href: "/admin", label: "Overview", icon: "overview", permission: "cases.view" },
  { href: "/admin/cases", label: "Cases", icon: "cases", permission: "cases.view" },
  { href: "/admin/payments", label: "Payments", icon: "payments", permission: "payments.view" },
  { href: "/admin/staff", label: "Staff", icon: "staff", permission: "staff.manage" },
  { href: "/admin/appearance", label: "Appearance", icon: "appearance", permission: "settings.manage" },
  { href: "/admin/audit", label: "Audit log", icon: "audit", permission: "audit.view" },
];

async function StaffShell({ children }: { children: React.ReactNode }) {
  await connection();
  const { user, role } = await requireStaffWithRole("cases.view");
  const { config } = getActiveBrand();
  return (
    <div className="flex min-h-screen bg-[color-mix(in_srgb,var(--color-primary)_2%,var(--color-bg))]">
      {/* Staff work on large screens, so the sidebar is always shown. */}
      <aside className={SIDE_NAV_STATIC_PANEL}>
        <SideNavBrand href="/admin" logoUrl={config.logoUrl} name={config.displayName} badge={ROLE_LABELS[role]} />
        <StaffNav
          items={NAV.filter((n) => roleHas(role, n.permission)).map(({ href, label, icon }) => ({ href, label, icon }))}
          own={{ href: "/dashboard", label: "My own cases" }}
        />
        <SideNavFooter email={user.email} />
      </aside>
      <main className="max-w-6xl flex-1 p-8">{children}</main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading…</div>}>
      <StaffShell>{children}</StaffShell>
    </Suspense>
  );
}
