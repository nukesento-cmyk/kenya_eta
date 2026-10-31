import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatWhen } from "@/lib/format-when";
import { nairobiMonth, nextTier, tierFor } from "@/lib/org/pricing";
import { getMembership } from "@/features/org/organizations";
import { listOrgOrders } from "@/features/org/cases";
import { casesThisMonth, getOrgBillingSettings, getVolumeTiers, listInvoices, owedAndOverdue } from "@/features/org/billing";
import { OrgFrame } from "@/components/org/org-frame";
import { PageLoader } from "@/components/approval-loader";

const money = (minor: number, currency: string) => new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(minor / 100);

const INVOICE_STATUS: Record<string, string> = { open: "This month (open)", issued: "Due", paid: "Paid", void: "Void" };

async function Billing() {
  await connection();
  const user = await requireUser();
  const membership = await getMembership(user.id);
  if (!membership) redirect("/org");
  const orgId = membership.organizationId;
  const [rows, settings, tiers, sofar, invoiceRows, owed] = await Promise.all([
    listOrgOrders(orgId),
    getOrgBillingSettings(orgId),
    getVolumeTiers(),
    casesThisMonth(orgId),
    listInvoices(orgId),
    owedAndOverdue(orgId),
  ]);
  const current = tierFor(sofar + 1, tiers);
  const next = nextTier(sofar, tiers);
  const month = nairobiMonth(new Date()).label;
  const currency = rows[0]?.currency ?? invoiceRows[0]?.currency ?? "KES";

  return (
    <OrgFrame membership={membership}>
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="how-title" className="app-card space-y-2 p-5 text-sm leading-6">
          <h2 id="how-title" className="font-semibold">
            How you pay
          </h2>
          {settings?.invoiceBilling ? (
            <>
              <p>
                <strong>Monthly invoice.</strong> &ldquo;Add to invoice&rdquo; sends a case to our team straight away; it&apos;s
                charged on that month&apos;s invoice, issued on the 1st and due in 14 days.
              </p>
              <p className="text-[var(--color-muted-fg)]">
                Credit limit {settings.creditLimitMinor ? money(settings.creditLimitMinor, currency) : "not set"} · owed now{" "}
                {money(owed.owedMinor, currency)}
                {owed.overdue && <span className="font-medium text-amber-800"> · an invoice is overdue</span>}
              </p>
            </>
          ) : (
            <p>
              <strong>Per case.</strong> Each case is paid when its traveler has confirmed, by whoever presses Pay. Want a monthly
              invoice instead? <Link href="/contact" className="underline">Ask us</Link>.
            </p>
          )}
          <p className="text-[var(--color-muted-fg)]">
            Government eTA fees aren&apos;t included: travelers pay those on the official portal.
          </p>
        </section>

        <section aria-labelledby="volume-title" className="app-card space-y-2 p-5 text-sm leading-6">
          <h2 id="volume-title" className="font-semibold">
            Volume pricing
          </h2>
          <p>
            {month}: <strong>{sofar}</strong> case{sofar === 1 ? "" : "s"} so far.{" "}
            {current ? (
              <span className="text-[var(--app-green-ink)]">Your next case is {current.percentOff}% off.</span>
            ) : (
              "Your next case is at the standard price."
            )}
            {next && ` From case ${next.tier.minCases} this month, it's ${next.tier.percentOff}% off.`}
          </p>
          {tiers.length > 0 && (
            <ul className="text-[var(--color-muted-fg)]">
              {tiers.map((t) => (
                <li key={t.minCases}>
                  From case {t.minCases} in a month: {t.percentOff}% off
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-[var(--color-muted-fg)]">Counted per calendar month (Kenya time), applied automatically at payment.</p>
        </section>
      </div>

      {invoiceRows.length > 0 && (
        <section aria-labelledby="invoices-title" className="space-y-3">
          <h2 id="invoices-title" className="font-semibold">
            Invoices
          </h2>
          <div className="app-card px-4 md:px-0">
            <table className="stack-table w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--app-line)] text-left">
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Month</th>
                  <th className="px-4 py-3 font-medium">Cases</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {invoiceRows.map((i) => {
                  const late = i.status === "issued" && i.dueAt && i.dueAt.getTime() < Date.now();
                  return (
                    <tr key={i.id} className="border-b border-[var(--app-line)] align-top last:border-0">
                      <td data-label="Invoice" className="px-4 py-3">
                        <Link href={`/org/billing/invoices/${i.id}`} className="font-mono text-[var(--color-primary)] underline">
                          {i.number}
                        </Link>
                      </td>
                      <td data-label="Month" className="px-4 py-3">
                        {nairobiMonth(new Date(i.periodStart.getTime() + 86_400_000)).label}
                      </td>
                      <td data-label="Cases" className="px-4 py-3">
                        {i.lines}
                      </td>
                      <td data-label="Total" className="whitespace-nowrap px-4 py-3">
                        {money(i.totalMinor ?? i.lineTotal, i.currency)}
                      </td>
                      <td data-label="Status" className={`px-4 py-3 ${late ? "font-medium text-amber-800" : ""}`}>
                        {late ? "Overdue" : INVOICE_STATUS[i.status]}
                        {i.status === "issued" && i.dueAt && <span className="block text-xs text-[var(--color-muted-fg)]">by {formatWhen(i.dueAt)}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="payments-title" className="space-y-3">
        <h2 id="payments-title" className="font-semibold">
          Payments
        </h2>
        {rows.length === 0 ? (
          <p className="app-card p-6 text-sm text-[var(--color-muted-fg)]">No payments yet.</p>
        ) : (
          <div className="app-card px-4 md:px-0">
            <table className="stack-table w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--app-line)] text-left">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">For</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Paid by</th>
                  <th className="px-4 py-3 font-medium">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-[var(--app-line)] align-top last:border-0">
                    <td data-label="Date" className="whitespace-nowrap px-4 py-3">
                      {formatWhen(r.createdAt)}
                    </td>
                    <td data-label="For" className="px-4 py-3">
                      {r.caseId ? (r.travelerName ?? "A case") : `Invoice ${r.reference.split("-").slice(0, 3).join("-")}`}
                    </td>
                    <td data-label="Amount" className="whitespace-nowrap px-4 py-3">
                      {money(r.amountMinor, r.currency)}
                      {r.status === "refunded" && <span className="block text-xs text-[var(--color-muted-fg)]">Refunded</span>}
                    </td>
                    <td data-label="Paid by" className="break-all px-4 py-3 text-[var(--color-muted-fg)]">
                      {r.paidBy ?? "—"}
                    </td>
                    <td data-label="Receipt" className="px-4 py-3">
                      {r.caseId && (
                        <Link href={`/cases/${r.caseId}/receipt`} className="text-[var(--color-primary)] underline">
                          View
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </OrgFrame>
  );
}

export default function OrgBillingPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading your organisation…" />}>
      <Billing />
    </Suspense>
  );
}
