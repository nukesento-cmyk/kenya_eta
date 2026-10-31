import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { CaseTable } from "@/components/case-table";
import { listCasesForUser } from "@/features/cases/service";
import { PageLoader } from "@/components/approval-loader";

async function DashboardContent() {
  await connection();
  const user = await requireUser();
  const cases = await listCasesForUser(user.id);
  return <CaseTable rows={cases} />;
}

export default function DashboardPage() {
  return (
    <div>
      <PageHeader
        title="Overview"
        description="Your active cases and next actions."
        action={
          <Link
            href="/cases/new"
            className="px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-sm font-medium"
          >
            New case
          </Link>
        }
      />
      <section>
        <h2 className="text-lg font-semibold mb-3">Recent cases</h2>
        <Suspense fallback={<PageLoader label="Loading your cases…" />}>
          <DashboardContent />
        </Suspense>
      </section>
    </div>
  );
}