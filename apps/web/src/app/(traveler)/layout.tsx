import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { getStaffRole } from "@/lib/permissions";
import { getActiveBrand } from "@/lib/brand-resolver";
import { AppShell } from "@/components/app-shell";

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  await connection(); // everything below is per request
  const user = await requireUser();
  const staffRole = await getStaffRole(user.id);
  const { config } = getActiveBrand();
  return (
    <AppShell
      sidebar={{
        email: user.email ?? "",
        isStaff: !!staffRole,
        brandName: config.displayName,
        logoUrl: config.logoUrl,
      }}
    >
      {children}
    </AppShell>
  );
}

export default function TravelerLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading…</div>}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
