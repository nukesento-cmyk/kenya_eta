import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireStaffWithRole } from "@/lib/auth";
import { getActiveBrand } from "@/lib/brand-resolver";
import { getSiteLogoUrl } from "@/features/settings/logo";
import { ROLE_LABELS, roleHas, type Permission } from "@/lib/permissions";
import type { StaffNavIcon } from "@/components/staff-nav";
import { StaffShell as StaffFrame } from "@/components/staff-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Each link only appears for roles that can use the page; the pages check
// the permission again themselves.
const NAV: { href: string; label: string; icon: StaffNavIcon; permission: Permission }[] = [
  { href: "/admin", label: "Overview", icon: "overview", permission: "cases.view" },
  { href: "/admin/cases", label: "Cases", icon: "cases", permission: "cases.view" },
  { href: "/admin/payments", label: "Payments", icon: "payments", permission: "payments.view" },
  { href: "/admin/organizations", label: "Organisations", icon: "organizations", permission: "organizations.view" },
  { href: "/admin/staff", label: "Staff", icon: "staff", permission: "staff.manage" },
  { href: "/admin/appearance", label: "Appearance", icon: "appearance", permission: "settings.manage" },
  { href: "/admin/emails", label: "Email addresses", icon: "emails", permission: "settings.manage" },
  { href: "/admin/audit", label: "Audit log", icon: "audit", permission: "audit.view" },
  { href: "/admin/system", label: "System status", icon: "system", permission: "settings.manage" },
  { href: "/admin/blog", label: "Blog", icon: "blog", permission: "blog.preview" },
];

async function StaffShell({ children }: { children: React.ReactNode }) {
  await connection();
  const { user, role } = await requireStaffWithRole(null); // writers have no case access
  const { config } = getActiveBrand();
  const logoUrl = await getSiteLogoUrl();
  return (
    <StaffFrame
      brand={{ name: config.displayName, logoUrl }}
      role={ROLE_LABELS[role]}
      email={user.email ?? ""}
      items={NAV.filter((n) => roleHas(role, n.permission)).map(({ href, label, icon }) => ({ href, label, icon }))}
    >
      {children}
    </StaffFrame>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton padded />}>
      <StaffShell>{children}</StaffShell>
    </Suspense>
  );
}
