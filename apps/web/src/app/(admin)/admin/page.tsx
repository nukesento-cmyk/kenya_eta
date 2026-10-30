import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { requireStaffWithRole } from "@/lib/auth";
import {
  PERMISSION_LABELS,
  ROLE_LABELS,
  permissionsFor,
  roleHas,
} from "@/lib/permissions";
import {
  QUEUE_FILTERS,
  countCasesByFilter,
  type QueueFilter,
} from "@/features/admin/cases";
import { paymentTotals } from "@/features/admin/payments";

function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(amountMinor / 100);
}

async function Overview() {
  await connection();
  const { role } = await requireStaffWithRole(null);
  // Writers only have the blog.
  if (!roleHas(role, "cases.view")) redirect("/admin/blog");
  const canPayments = roleHas(role, "payments.view");
  const [counts, totals] = await Promise.all([
    countCasesByFilter(),
    canPayments ? paymentTotals(30) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {(Object.keys(QUEUE_FILTERS) as QueueFilter[]).map((key) => (
          <Link
            key={key}
            href={`/admin/cases?filter=${key}`}
            className="p-4 rounded-lg border border-[var(--color-muted)] hover:border-[var(--color-primary)]"
          >
            <p className="text-sm text-[var(--color-muted-fg)]">{QUEUE_FILTERS[key].label}</p>
            <p className="text-2xl font-semibold mt-1">{counts[key]}</p>
          </Link>
        ))}
      </div>

      {totals && (
        <section className="space-y-3">
          <h2 className="font-semibold">Payments, last 30 days</h2>
          {totals.length === 0 ? (
            <p className="text-sm text-[var(--color-muted-fg)]">No payments yet.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {totals.map((t) => (
                <Link
                  key={t.currency}
                  href="/admin/payments"
                  className="p-4 rounded-lg border border-[var(--color-muted)] hover:border-[var(--color-primary)] text-sm space-y-1"
                >
                  <p className="text-[var(--color-muted-fg)]">Received ({t.count} payments)</p>
                  <p className="text-2xl font-semibold">{formatMoney(t.paidMinor, t.currency)}</p>
                  <p className="text-[var(--color-muted-fg)]">
                    Refunded {formatMoney(t.refundedMinor, t.currency)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-2 text-sm max-w-xl">
        <h2 className="font-semibold">Your role: {ROLE_LABELS[role]}</h2>
        <p className="text-[var(--color-muted-fg)]">You can:</p>
        <ul className="list-disc pl-5 space-y-1">
          {permissionsFor(role).map((p) => (
            <li key={p}>{PERMISSION_LABELS[p]}</li>
          ))}
        </ul>
        <p className="text-[var(--color-muted-fg)]">
          Need more access? Ask an admin to change your role.
        </p>
      </section>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <div>
      <PageHeader title="Overview" description="Case queue and what your role can do." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <Overview />
      </Suspense>
    </div>
  );
}
