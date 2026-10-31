import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { invoices, orders, organizations, payments, profiles, refunds } from "@etahelp/db";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getActiveBrand } from "@/lib/brand-resolver";
import { PageHeader } from "@/components/page-header";
import { PrintButton } from "@/components/print-button";
import { RefreshWhilePending } from "@/components/refresh-while-pending";
import { getCaseForUser } from "@/features/cases/service";

const OFFICIAL_PORTAL = "https://www.etakenya.go.ke";

function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(
    amountMinor / 100,
  );
}

function formatDate(d: Date) {
  return d.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });
}

const STATUS_TEXT: Record<string, string> = {
  paid: "Paid",
  pending: "Confirming your payment…",
  failed: "Payment not completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const REFUND_TEXT: Record<string, string> = {
  pending: "Refund requested",
  processing: "Refund in progress",
  needs_attention: "Refund delayed — our team is on it",
  processed: "Refunded",
  failed: "Refund failed — our team will contact you",
};

async function ReceiptContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id: caseId } = await params;
  const user = await requireUser();

  // Ownership + valid-id check (a malformed id is "not found", not a 500).
  const caseRow = await getCaseForUser(caseId, user.id);
  if (!caseRow) notFound();

  // Prefer the paid order; otherwise show the most recent attempt. (The case
  // check above already limits this to the case's owner or its organisation.)
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.caseId, caseId))
    .orderBy(sql`(${orders.status} in ('paid', 'refunded', 'invoiced')) desc`, desc(orders.createdAt))
    .limit(1);
  if (!order) notFound();

  // eTAhelp Business: charged to the organisation's monthly invoice; the invoice is the bill.
  if (order.status === "invoiced") {
    const [inv] = order.invoiceId
      ? await db.select({ id: invoices.id, number: invoices.number, status: invoices.status }).from(invoices).where(eq(invoices.id, order.invoiceId)).limit(1)
      : [];
    return (
      <div className="max-w-md space-y-4">
        <div className="space-y-2 rounded-md border border-[var(--color-muted)] p-4 text-sm">
          <p className="text-base font-semibold">On your organisation&apos;s invoice</p>
          <p>
            <strong>Amount:</strong> {formatMoney(order.amountMinor, order.currency)}
          </p>
          {inv && (
            <p>
              <strong>Invoice:</strong>{" "}
              <Link href={`/org/billing/invoices/${inv.id}`} className="underline">
                {inv.number}
              </Link>{" "}
              ({inv.status === "open" ? "this month's, not issued yet" : inv.status})
            </p>
          )}
        </div>
        <Link href={`/cases/${caseId}`} className="block text-sm underline">
          Back to the case
        </Link>
      </div>
    );
  }

  const isPaid = order.status === "paid" || order.status === "refunded";
  const ref = caseId.slice(0, 8);

  if (!isPaid) {
    return (
      <div className="max-w-md space-y-4">
        {order.status === "pending" && <RefreshWhilePending />}
        <div className="p-4 rounded-md border border-[var(--color-muted)] text-sm space-y-2">
          <p className="text-base font-semibold">{STATUS_TEXT[order.status] ?? order.status}</p>
          <p>
            <strong>Amount:</strong> {formatMoney(order.amountMinor, order.currency)}
          </p>
          <p>
            <strong>Reference:</strong> {order.reference}
          </p>
        </div>
        {order.status === "pending" && (
          <p className="text-xs text-[var(--color-muted-fg)]">
            This usually takes a few seconds. If it doesn&apos;t update, check back
            shortly — you won&apos;t be charged twice.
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

  const [[profile], [payment], refundRows, [org]] = await Promise.all([
    db
      .select({ fullName: profiles.fullName, email: profiles.email })
      .from(profiles)
      .where(eq(profiles.id, order.ownerUserId))
      .limit(1),
    db
      .select({ createdAt: payments.createdAt })
      .from(payments)
      .where(and(eq(payments.orderId, order.id), eq(payments.status, "successful")))
      .orderBy(asc(payments.createdAt))
      .limit(1),
    db
      .select({
        amountMinor: refunds.amountMinor,
        currency: refunds.currency,
        status: refunds.status,
        updatedAt: refunds.updatedAt,
      })
      .from(refunds)
      .where(eq(refunds.orderId, order.id))
      .orderBy(desc(refunds.createdAt)),
    // eTAhelp Business: billed to the organisation, paid by one of its members.
    order.organizationId
      ? db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, order.organizationId)).limit(1)
      : Promise.resolve([] as { name: string }[]),
  ]);

  const { config } = getActiveBrand();
  const paidAt = payment?.createdAt ?? order.createdAt;
  const service = caseRow.serviceName ?? "Application assistance";

  return (
    <div className="max-w-2xl space-y-6">
      <article className="p-6 rounded-md border border-[var(--color-muted)] text-sm space-y-6 bg-white">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-lg font-semibold">{config.displayName}</p>
            <p>{config.legalEntity}</p>
            <p className="text-[var(--color-muted-fg)]">{config.companyAddress}</p>
            <p className="text-[var(--color-muted-fg)]">{config.supportEmail}</p>
          </div>
          <div className="text-right">
            <p className="text-base font-semibold">{STATUS_TEXT[order.status]}</p>
            <p className="text-[var(--color-muted-fg)]">{formatDate(paidAt)}</p>
          </div>
        </header>

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          <dt className="text-[var(--color-muted-fg)]">Receipt number</dt>
          <dd className="font-mono break-all">{order.reference}</dd>
          <dt className="text-[var(--color-muted-fg)]">Billed to</dt>
          <dd>
            {org ? (
              <>
                {org.name}
                <span className="block text-[var(--color-muted-fg)]">
                  Paid by {profile?.fullName ? `${profile.fullName}, ` : ""}
                  {profile?.email ?? ""}
                </span>
              </>
            ) : (
              <>
                {profile?.fullName ? `${profile.fullName}, ` : ""}
                {profile?.email ?? user.email}
              </>
            )}
          </dd>
          <dt className="text-[var(--color-muted-fg)]">Case</dt>
          <dd>{ref}</dd>
        </dl>

        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-muted)] text-left">
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[var(--color-muted)]">
              <td className="py-2 pr-4">
                {config.displayName} service fee — {service}
              </td>
              <td className="py-2 text-right whitespace-nowrap">
                {formatMoney(order.amountMinor, order.currency)}
              </td>
            </tr>
            <tr className="border-b border-[var(--color-muted)] text-[var(--color-muted-fg)]">
              <td className="py-2 pr-4">
                Government of Kenya eTA fee
                <span className="block text-xs">
                  Set and collected by the Government of Kenya when you submit on the
                  official portal ({OFFICIAL_PORTAL.replace("https://", "")}).
                </span>
              </td>
              <td className="py-2 text-right whitespace-nowrap">Not included</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="pt-3 text-left font-semibold">
                Total paid to {config.displayName}
              </th>
              <td className="pt-3 text-right font-semibold whitespace-nowrap">
                {formatMoney(order.amountMinor, order.currency)}
              </td>
            </tr>
          </tfoot>
        </table>

        {refundRows.length > 0 && (
          <section className="space-y-1">
            <h2 className="font-semibold">Refunds</h2>
            {refundRows.map((r, i) => (
              <p key={i}>
                {REFUND_TEXT[r.status] ?? r.status}: {formatMoney(r.amountMinor, r.currency)}
                {r.status === "processed" ? ` on ${formatDate(r.updatedAt)}` : ""}
              </p>
            ))}
          </section>
        )}

        <p className="text-xs text-[var(--color-muted-fg)]">
          {config.displayName} is a private assistance service, not the Government of
          Kenya. This receipt covers our service fee only. It is not a government
          receipt and does not show the status of your eTA, which you can check on the
          official portal.
        </p>
      </article>

      <div className="flex flex-wrap items-center gap-4 print:hidden">
        <PrintButton />
        <Link href={`/cases/${caseId}`} className="text-sm underline">
          Back to your case
        </Link>
      </div>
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
      <div className="print:hidden">
        <PageHeader title="Receipt" />
      </div>
      <Suspense
        fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}
      >
        <ReceiptContent params={params} />
      </Suspense>
    </div>
  );
}
