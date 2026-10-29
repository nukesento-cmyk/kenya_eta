import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { CaseTable } from "@/components/case-table";
import { requireStaff } from "@/lib/auth";
import {
  QUEUE_FILTERS,
  isQueueFilter,
  listCaseQueue,
  type QueueFilter,
} from "@/features/admin/cases";

async function Queue({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; mine?: string }>;
}) {
  await connection();
  const user = await requireStaff("cases.view");
  const params = await searchParams;
  const filter: QueueFilter = isQueueFilter(params.filter)
    ? params.filter
    : "needs_action";
  const mine = params.mine === "1";
  const rows = await listCaseQueue(filter, { mineOnly: mine ? user.id : undefined });

  const tab = (f: QueueFilter, m: boolean) =>
    `/admin/cases?filter=${f}${m ? "&mine=1" : ""}`;

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2 text-sm">
        {(Object.keys(QUEUE_FILTERS) as QueueFilter[]).map((f) => (
          <Link
            key={f}
            href={tab(f, mine)}
            aria-current={f === filter ? "page" : undefined}
            className={`px-3 py-1.5 rounded-md border ${
              f === filter
                ? "border-[var(--color-primary)] font-medium"
                : "border-[var(--color-muted)]"
            }`}
          >
            {QUEUE_FILTERS[f].label}
          </Link>
        ))}
        <Link href={tab(filter, !mine)} className="px-3 py-1.5 underline">
          {mine ? "Show everyone's" : "Assigned to me"}
        </Link>
      </nav>
      <CaseTable rows={rows} hrefBase="/admin/cases" staffView />
    </div>
  );
}

export default function AdminCasesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; mine?: string }>;
}) {
  return (
    <div>
      <PageHeader
        title="Case queue"
        description="Oldest first. Open a case to review it."
      />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted)]">Loading…</p>}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
