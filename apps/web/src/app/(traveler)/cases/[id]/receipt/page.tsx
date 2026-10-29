import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { orders } from "@etahelp/db";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { RefreshWhilePending } from "@/components/refresh-while-pending";
import { getCaseForUser } from "@/features/cases/service";

function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(
    amountMinor / 100,
  );
}

const STATUS_TEXT: Record<string, string> = {
  paid: "Paid",
  pending: "Confirming your payment…",
  failed: "Payment not completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

async function ReceiptContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id: caseId } = await params;
  const user = await requireUser();

  // Ownership + valid-id check (a malformed id is "not found", not a 500).
  const caseRow = await getCaseForUser(caseId, user.id);
  if (!caseRow) notFound();

  // Prefer the paid order; otherwise show the most recent attempt.
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.caseId, caseId), eq(orders.ownerUserId, user.id)))
    .orderBy(sql`(${orders.status} = 'paid') desc`, desc(orders.createdAt))
    .limit(1);
  if (!order) notFound();

  return (
    <div className="max-w-md space-y-4">
      {order.status === "pending" && <RefreshWhilePending />}

      <div className="p-4 rounded-md border border-[var(--color-muted)] text-sm space-y-2">
        <p className="text-base font-semibold">
          {STATUS_TEXT[order.status] ?? order.status}
        </p>
        <p>
          <strong>Amount:</strong>{" "}
          {formatMoney(order.amountMinor, order.currency)}
        </p>
        <p>
          <strong>Reference:</strong> {order.reference}
        </p>
        <p>
          <strong>Date:</strong> {order.createdAt.toLocaleString("en-KE")}
        </p>
        <p className="text-xs text-[var(--color-muted)]">
          This is the eTAhelp service fee. Government eTA fees are paid
          separately on the official Kenya eTA portal.
        </p>
      </div>

      {order.status === "pending" && (
        <p className="text-xs text-[var(--color-muted)]">
          This usually takes a few seconds. If it doesn&apos;t update, check
          back shortly — you won&apos;t be charged twice.
        </p>
      )}
      {order.status === "failed" && (
        <Link
          href={`/cases/${caseId}/checkout`}
          className="inline-block px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-sm font-medium"
        >
          Try again
        </Link>
      )}

      <Link href={`/cases/${caseId}`} className="block text-sm underline">
        Back to your case
      </Link>
    </div>
  );
}

export default function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div>
      <PageHeader title="Receipt" />
      <Suspense
        fallback={<p className="text-sm text-[var(--color-muted)]">Loading…</p>}
      >
        <ReceiptContent params={params} />
      </Suspense>
    </div>
  );
}
