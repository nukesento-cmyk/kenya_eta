import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import {
  QUEUE_FILTERS,
  countCasesByFilter,
  type QueueFilter,
} from "@/features/admin/cases";

async function Counts() {
  await connection();
  await requireStaff("cases.view");
  const counts = await countCasesByFilter();
  return (
    <div className="grid md:grid-cols-4 gap-4">
      {(Object.keys(QUEUE_FILTERS) as QueueFilter[]).map((key) => (
        <Link
          key={key}
          href={`/admin/cases?filter=${key}`}
          className="p-4 rounded-lg border border-[var(--color-muted)] hover:border-[var(--color-primary)]"
        >
          <p className="text-sm text-[var(--color-muted)]">
            {QUEUE_FILTERS[key].label}
          </p>
          <p className="text-2xl font-semibold mt-1">{counts[key]}</p>
        </Link>
      ))}
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <div>
      <PageHeader title="Admin overview" description="Case queue and operational state." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted)]">Loading…</p>}>
        <Counts />
      </Suspense>
    </div>
  );
}
