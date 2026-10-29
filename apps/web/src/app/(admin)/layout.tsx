import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireStaffWithRole } from "@/lib/auth";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/cases", label: "Cases" },
  { href: "/admin/brands", label: "Brands" },
  { href: "/admin/organizations", label: "Organizations" },
];

async function StaffShell({ children }: { children: React.ReactNode }) {
  await connection();
  const { user, role } = await requireStaffWithRole("cases.view");
  return (
    <div className="flex min-h-screen">
      <aside className="w-56 border-r border-[var(--color-muted)] p-4">
        <p className="text-xs uppercase tracking-wide text-[var(--color-muted)] mb-3">
          Admin
        </p>
        <nav className="space-y-1">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="block px-3 py-2 rounded-md text-sm hover:bg-[var(--color-muted)]"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <p className="mt-6 text-xs text-[var(--color-muted)] break-all">{user.email}</p>
        <p className="text-xs text-[var(--color-muted)]">Role: {role}</p>
        <form action="/sign-out" method="post" className="mt-2">
          <button className="text-xs underline text-[var(--color-muted)]">Sign out</button>
        </form>
      </aside>
      <main className="flex-1 p-8 max-w-6xl">{children}</main>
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
