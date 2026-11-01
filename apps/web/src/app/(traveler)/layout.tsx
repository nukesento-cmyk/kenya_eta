import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/lib/auth";
import { getStaffRole } from "@/lib/permissions";
import { getActiveBrand } from "@/lib/brand-resolver";
import { getSiteLogoUrl } from "@/features/settings/logo";
import { AppShell } from "@/components/app-shell";

// Private or account pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  await connection(); // everything below is per request
  const user = await requireUser();
  const staffRole = await getStaffRole(user.id);
  const { config } = getActiveBrand();
  const logoUrl = await getSiteLogoUrl();
  return (
    <AppShell
      sidebar={{
        email: user.email ?? "",
        isStaff: !!staffRole,
        brandName: config.displayName,
        logoUrl,
      }}
    >
      {children}
    </AppShell>
  );
}

export default function TravelerLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton padded />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
