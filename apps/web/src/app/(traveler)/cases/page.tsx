import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { CaseTable } from "@/components/case-table";
import { listCasesForUser } from "@/features/cases/service";

async function CasesContent() {
  await connection();
  const user = await requireUser();
  const cases = await listCasesForUser(user.id);
  return <CaseTable rows={cases} />;
}

export default function CasesPage() {
  return (
    <div>
      <PageHeader title="My cases" description="Every assistance request you've created." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading cases…</p>}>
        <CasesContent />
      </Suspense>
    </div>
  );
}