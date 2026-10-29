import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { DashboardSidebar } from "@/components/dashboard-sidebar";

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  await connection();  // ← marks everything after this as request-time
  const user = await requireUser();
  return (
    <div className="flex min-h-screen">
      <DashboardSidebar email={user.email ?? ""} />
      <main className="flex-1 p-8 max-w-5xl">{children}</main>
    </div>
  );
}

export default function TravelerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading…</div>}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}