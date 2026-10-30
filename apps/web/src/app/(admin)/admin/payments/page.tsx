import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import {
  PAYMENT_FILTERS,
  isPaymentFilter,
  listPayments,
  type PaymentFilter,
} from "@/features/admin/payments";

function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(amountMinor / 100);
}

async function Payments({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await connection();
  await requireStaff("payments.view");
  const params = await searchParams;
  const filter: PaymentFilter = isPaymentFilter(params.filter) ? params.filter : "paid";
  const rows = await listPayments(filter);

  return (
    <div className="space-y-4">
      <nav aria-label="Payment filters" className="flex flex-wrap gap-2 text-sm">
        {(Object.keys(PAYMENT_FILTERS) as PaymentFilter[]).map((f) => (
          <Link
            key={f}
            href={`/admin/payments?filter=${f}`}
            aria-current={f === filter ? "page" : undefined}
            className={`px-3 py-1.5 rounded-md border ${
              f === filter ? "border-[var(--color-primary)] font-medium" : "border-[var(--color-muted)]"
            }`}
          >
            {PAYMENT_FILTERS[f].label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="p-8 text-center text-sm text-[var(--color-muted-fg)] border border-dashed border-[var(--color-muted)] rounded-lg">
          No payments here.
        </p>
      ) : (
        <div className="md:overflow-x-auto">
          <table className="stack-table w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--color-muted)] text-left">
                <th className="py-2 pr-4 font-medium">Date</th>
                <th className="py-2 pr-4 font-medium">Reference</th>
                <th className="py-2 pr-4 font-medium">Traveler</th>
                <th className="py-2 pr-4 font-medium">Service</th>
                <th className="py-2 pr-4 font-medium text-right">Amount</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 font-medium">Case</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-[var(--color-muted)]">
                  <td data-label="Date" className="py-2 pr-4 whitespace-nowrap">
                    {r.createdAt.toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" })}
                  </td>
                  <td data-label="Reference" className="py-2 pr-4 font-mono text-xs break-all">{r.reference}</td>
                  <td data-label="Traveler" className="py-2 pr-4 break-all">{r.travelerEmail}</td>
                  <td data-label="Service" className="py-2 pr-4">{r.serviceName ?? "—"}</td>
                  <td data-label="Amount" className="py-2 pr-4 text-right whitespace-nowrap">
                    {formatMoney(r.amountMinor, r.currency)}
                  </td>
                  <td data-label="Status" className="py-2 pr-4">
                    {r.status}
                    {r.refundStatus && r.status !== "refunded" && (
                      <span className="block text-xs text-[var(--color-muted-fg)]">
                        refund {r.refundStatus.replace(/_/g, " ")}
                      </span>
                    )}
                  </td>
                  <td data-label="Case" className="py-2">
                    {r.caseId ? (
                      <Link href={`/admin/cases/${r.caseId}`} className="underline">
                        {r.caseId.slice(0, 8)}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-[var(--color-muted-fg)]">Newest first, up to 200.</p>
        </div>
      )}
    </div>
  );
}

export default function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  return (
    <div>
      <PageHeader
        title="Payments"
        description="eTAhelp service fees. Refunds are issued from the case page."
      />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <Payments searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
