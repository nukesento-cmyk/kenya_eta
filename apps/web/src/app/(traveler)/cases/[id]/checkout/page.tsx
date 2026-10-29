import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { getCheckoutState } from "@/features/orders/service";
import { startCheckoutAction } from "./actions";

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

  const { price, canPay, answersComplete } = state;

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
          </p>
          <p className="text-xs text-[var(--color-muted-fg)]">
            eTAhelp service fee only. Government eTA fees are paid separately
            on the official Kenya eTA portal.
          </p>
        </div>
      ) : (
        <p className="text-sm">Pricing for this service isn&apos;t available yet.</p>
      )}

      {canPay ? (
        <form action={startCheckoutAction}>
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
          {answersComplete
            ? "This case can't be paid right now."
            : "Answer all required questions and upload your documents first."}{" "}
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
