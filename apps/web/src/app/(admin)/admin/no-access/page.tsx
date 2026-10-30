import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireStaffWithRole } from "@/lib/auth";
import { ROLE_LABELS, roleHas } from "@/lib/permissions";
import { StatusScreen } from "@/components/status-screen";

// Where staff land when they open a page their role doesn't include
// (requireStaffWithRole sends them here instead of silently bouncing them).
async function NoAccess() {
  await connection();
  const { role } = await requireStaffWithRole(null);
  return (
    <StatusScreen
      eyebrow="Access denied"
      title="You don't have access to that page"
      actions={
        <>
          <Link href="/admin" className="btn-primary">Go to Overview</Link>
          {roleHas(role, "cases.view") && (
            <Link href="/admin/cases" className="btn-secondary">Go to Cases</Link>
          )}
        </>
      }
    >
      <p>
        Your role, <strong className="text-[var(--color-fg)]">{ROLE_LABELS[role]}</strong>, doesn&apos;t include it.
        The menu shows everything you can use.
      </p>
      <p>If you need it for your work, ask an admin to change your role.</p>
    </StatusScreen>
  );
}

export default function NoAccessPage() {
  return (
    <Suspense>
      <NoAccess />
    </Suspense>
  );
}
