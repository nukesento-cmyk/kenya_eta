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
  searchParams: Promise<{ filter?: string; mine?: string; unassigned?: string }>;
}) {
  await connection();
  const user = await requireStaff("cases.view");
  const params = await searchParams;
  const filter: QueueFilter = isQueueFilter(params.filter)
    ? params.filter
    : "needs_action";
  const who: "all" | "mine" | "unassigned" =
    params.mine === "1" ? "mine" : params.unassigned === "1" ? "unassigned" : "all";
  const rows = await listCaseQueue(filter, {
    mineOnly: who === "mine" ? user.id : undefined,
    unassignedOnly: who === "unassigned",
  });

  const tab = (f: QueueFilter, w: typeof who) =>
    `/admin/cases?filter=${f}${w === "mine" ? "&mine=1" : w === "unassigned" ? "&unassigned=1" : ""}`;

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2 text-sm">
        {(Object.keys(QUEUE_FILTERS) as QueueFilter[]).map((f) => (
          <Link
            key={f}
            href={tab(f, who)}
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
        <span className="flex w-full flex-wrap gap-1 sm:ml-auto sm:w-auto" aria-label="Whose cases">
          {(
            [
              ["all", "Everyone's"],
              ["mine", "Assigned to me"],
              ["unassigned", "Unassigned"],
            ] as const
          ).map(([w, label]) => (
            <Link
              key={w}
              href={tab(filter, w)}
              aria-current={w === who ? "true" : undefined}
              className={`px-3 py-1.5 rounded-md ${w === who ? "bg-[var(--app-navy-tint)] font-medium" : "underline"}`}
            >
              {label}
            </Link>
          ))}
        </span>
      </nav>
      <CaseTable rows={rows} hrefBase="/admin/cases" staffView />
    </div>
  );
}

export default function AdminCasesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; mine?: string; unassigned?: string }>;
}) {
  return (
    <div>
      <PageHeader
        title="Case queue"
        description="Oldest first. Open a case to review it."
      />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
