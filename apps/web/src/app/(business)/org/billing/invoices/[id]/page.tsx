import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getActiveBrand } from "@/lib/brand-resolver";
import { formatWhen } from "@/lib/format-when";
import { nairobiMonth } from "@/lib/org/pricing";
import { getMemberships } from "@/features/org/organizations";
import { getInvoice } from "@/features/org/billing";
import { getEmailSettings } from "@/features/settings/emails";
import { PrintButton } from "@/components/print-button";
import { PageLoader } from "@/components/approval-loader";
import { payInvoiceAction } from "../../../actions";

const money = (minor: number, currency: string) => new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(minor / 100);

async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await connection();
  const [{ id }, { error }, user] = await Promise.all([params, searchParams, requireUser()]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const inv = await getInvoice(id);
  // Members of the invoice's organisation only (whichever one they're working in).
  if (!inv || !(await getMemberships(user.id)).some((m) => m.organizationId === inv.organizationId)) notFound();
  const { config } = getActiveBrand();
  const { support_email: supportEmail } = await getEmailSettings();
  const month = nairobiMonth(new Date(inv.periodStart.getTime() + 86_400_000)).label;
  const status =
    inv.status === "paid"
      ? `Paid ${inv.paidAt ? formatWhen(inv.paidAt) : ""}${inv.paidMethod === "bank_transfer" ? " (bank transfer)" : ""}`
      : inv.status === "issued"
        ? inv.overdue
          ? `Overdue (was due ${inv.dueAt ? formatWhen(inv.dueAt) : ""})`
          : `Due by ${inv.dueAt ? formatWhen(inv.dueAt) : ""}`
        : inv.status === "open"
          ? `Open: cases added in ${month} are charged here. It's issued at the start of next month.`
          : "Void";

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/org/billing" className="text-sm text-[var(--color-muted-fg)] underline">
        Back to billing
      </Link>
      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {error}
        </p>
      )}
      <article className="space-y-6 rounded-md border border-[var(--color-muted)] bg-white p-6 text-sm">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-lg font-semibold">{config.displayName}</p>
            <p>{config.legalEntity}</p>
            <p className="text-[var(--color-muted-fg)]">{config.companyAddress}</p>
            <p className="text-[var(--color-muted-fg)]">{supportEmail}</p>
          </div>
          <div className="text-right">
            <p className="text-base font-semibold">Invoice</p>
            <p className="font-mono">{inv.number}</p>
          </div>
        </header>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          <dt className="text-[var(--color-muted-fg)]">Billed to</dt>
          <dd>{inv.organizationName}</dd>
          <dt className="text-[var(--color-muted-fg)]">For</dt>
          <dd>{month}</dd>
          {inv.issuedAt && (
            <>
              <dt className="text-[var(--color-muted-fg)]">Issued</dt>
              <dd>{formatWhen(inv.issuedAt)}</dd>
            </>
          )}
          <dt className="text-[var(--color-muted-fg)]">Status</dt>
          <dd className={inv.overdue ? "font-medium text-amber-800" : ""}>{status}</dd>
        </dl>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-muted)] text-left">
              <th className="py-2 font-medium">Case</th>
              <th className="py-2 font-medium">Traveler</th>
              <th className="py-2 font-medium">Added</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l) => (
              <tr key={l.orderId} className="border-b border-[var(--color-muted)]">
                <td className="py-2 font-mono">{l.caseId?.slice(0, 8)}</td>
                <td className="py-2">{l.travelerName ?? "—"}</td>
                <td className="py-2">{l.createdAt.toLocaleDateString("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" })}</td>
                <td className="py-2 text-right">{money(l.amountMinor, inv.currency)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} className="pt-3 font-semibold">
                Total (eTAhelp service fees)
              </td>
              <td className="pt-3 text-right font-semibold">{money(inv.total, inv.currency)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="text-xs text-[var(--color-muted-fg)]">
          Prices include any volume discount. Government eTA fees are not included; travelers pay them on the official
          portal.
        </p>
      </article>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center print:hidden">
        {inv.status === "issued" && (
          <form action={payInvoiceAction}>
            <input type="hidden" name="invoiceId" value={inv.id} />
            <button className="btn-primary w-full sm:w-auto">Pay {money(inv.total, inv.currency)} now</button>
          </form>
        )}
        <PrintButton />
      </div>
      {inv.status === "issued" && (
        <p className="text-sm text-[var(--color-muted-fg)] print:hidden">
          Paying by bank transfer? Use <span className="font-mono">{inv.number}</span> as the reference, and email{" "}
          <a href={`mailto:${supportEmail}`} className="underline">
            {supportEmail}
          </a>{" "}
          for our bank details. We mark it paid when the money arrives.
        </p>
      )}
    </div>
  );
}

export default function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your invoice…" />}>
      <Invoice params={params} searchParams={searchParams} />
    </Suspense>
  );
}
