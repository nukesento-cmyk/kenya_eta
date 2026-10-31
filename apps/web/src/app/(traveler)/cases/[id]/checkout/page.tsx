import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { getCheckoutState } from "@/features/orders/service";
import { addToInvoiceAction, startCheckoutAction } from "./actions";

function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(
    amountMinor / 100,
  );
}

async function CheckoutContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const user = await requireUser();

  const state = await getCheckoutState(id, user.id);
  if (!state) notFound();
  if (state.paidOrder) redirect(`/cases/${id}/receipt`);

  const { price, canPay, answersComplete, invoicing, blockedReason } = state;
  const discount = price && "percentOff" in price && price.percentOff > 0 ? price : null;

  return (
    <div className="max-w-md space-y-4">
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {price ? (
        <div className="p-4 rounded-md border border-[var(--color-muted)] space-y-1">
          <p className="text-sm">{price.serviceName}</p>
          <p className="text-2xl font-semibold">
            {formatMoney(price.amountMinor, price.currency)}
            {discount && (
              <span className="ml-2 text-sm font-normal text-[var(--color-muted-fg)] line-through">
                {formatMoney(discount.baseAmountMinor, price.currency)}
              </span>
            )}
          </p>
          {discount && (
            <p className="text-xs text-[var(--app-green-ink)]">
              Volume price: {discount.percentOff}% off, as your organisation&apos;s case number {discount.nth} this month.
            </p>
          )}
          <p className="text-xs text-[var(--color-muted-fg)]">
            eTAhelp service fee only. Government eTA fees are paid separately
            on the official Kenya eTA portal.
          </p>
        </div>
      ) : (
        <p className="text-sm">Pricing for this service isn&apos;t available yet.</p>
      )}

      {canPay && invoicing?.ok && (
        <form action={addToInvoiceAction} className="space-y-3 rounded-md border border-[var(--color-primary)] p-4">
          <input type="hidden" name="caseId" value={id} />
          <p className="text-sm font-medium">Add to this month&apos;s invoice</p>
          <p className="text-xs text-[var(--color-muted-fg)]">
            The case goes to our team now. Your organisation pays for it on its monthly invoice.
          </p>
          <label className="flex items-start gap-2 text-sm">
            <input name="acceptTerms" type="checkbox" required className="mt-1" />
            <span>
              I agree to the{" "}
              <Link href="/terms#business" target="_blank" className="underline">
                Terms of Service, including business accounts and refunds
              </Link>
              .
            </span>
          </label>
          <button type="submit" className="btn-primary w-full">
            Add to invoice
          </button>
        </form>
      )}
      {canPay && invoicing && !invoicing.ok && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">{invoicing.reason}</p>
      )}

      {canPay ? (
        <form action={startCheckoutAction}>
          {invoicing?.ok && <p className="mb-3 text-sm text-[var(--color-muted-fg)]">Or pay for this case now:</p>}
          <input type="hidden" name="caseId" value={id} />
          <label className="flex items-start gap-2 text-sm mb-3">
            <input name="acceptTerms" type="checkbox" required className="mt-1" />
            <span>
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="underline">
                Terms of Service and refund policy
              </Link>
              , and understand eTAhelp does not issue eTAs or guarantee approval.
            </span>
          </label>
          <button
            type="submit"
            className="w-full px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium"
          >
            Continue to secure payment
          </button>
        </form>
      ) : (
        <p className="text-sm text-[var(--color-muted-fg)]">
          {!answersComplete
            ? "Answer all required questions and upload your documents first."
            : blockedReason ?? "This case can't be paid right now."}{" "}
          <Link href={`/cases/${id}`} className="underline">
            Back to your case
          </Link>
        </p>
      )}
    </div>
  );
}

export default function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div>
      <PageHeader title="Pay for assistance" />
      <Suspense
        fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}
      >
        <CheckoutContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
