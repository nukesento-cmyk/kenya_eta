import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { CaseTimeline } from "@/components/case-timeline";
import { RequirementForm } from "@/components/requirement-form";
import { AnswerList } from "@/components/answer-list";
import { MessageThread } from "@/components/message-thread";
import { listCaseEvents } from "@/features/cases/service";
import { listCaseMessages } from "@/features/cases/messages";
import { getCheckoutState } from "@/features/orders/service";
import {
  completeAnswersAction,
  confirmSubmittedAction,
  resubmitAnswersAction,
  saveAnswersAction,
  travelerMessageAction,
} from "./actions";

/** Official government portal. eTAhelp never submits on the traveler's behalf. */
const OFFICIAL_ETA_PORTAL = "https://www.etakenya.go.ke";

const STATUS_HELP: Record<string, string> = {
  draft: "Answer the questions and upload your documents, then pay to start our review.",
  awaiting_payment: "Your payment hasn't been confirmed yet.",
  in_progress: "Paid. Your case is in the queue for review by our team.",
  under_review: "Our team is reviewing your information.",
  awaiting_customer: "We need a few changes from you. See the request below.",
  ready_for_handoff: "Your information is checked and ready to submit on the official portal.",
  handed_off: "You've submitted on the official portal. We'll close this case shortly.",
  completed: "This case is complete.",
  cancelled: "This case was cancelled.",
};

function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(
    amountMinor / 100,
  );
}

async function CaseDetail({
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
  const { caseRow, price, paidOrder, canPay, answersComplete } = state;
  const [events, messages] = await Promise.all([
    listCaseEvents(caseRow.id),
    listCaseMessages(caseRow.id, { includeInternal: false }),
  ]);

  const status = caseRow.status;
  const isDraft = status === "draft" && !paidOrder;
  const needsCorrection = status === "awaiting_customer";
  const closed = status === "completed" || status === "cancelled";
  const latestCorrection = [...messages]
    .reverse()
    .find((m) => m.kind === "correction_request");

  return (
    <div>
      <PageHeader
        title={`Case ${caseRow.id.slice(0, 8)}`}
        description={caseRow.serviceName ?? undefined}
        action={<StatusBadge status={status} />}
      />

      {error && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          {error}
        </p>
      )}
      <p className="mb-6 text-sm">{STATUS_HELP[status]}</p>

      <section className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-8">
          {needsCorrection && latestCorrection && (
            <div className="p-4 rounded-md border border-amber-400 bg-amber-50 text-sm">
              <p className="font-semibold mb-1">Changes requested</p>
              <p className="whitespace-pre-wrap">{latestCorrection.body}</p>
            </div>
          )}

          {status === "ready_for_handoff" && (
            <div className="p-4 rounded-md border border-[var(--color-primary)] space-y-3 text-sm">
              <p className="font-semibold">Next: submit on the official Kenya eTA portal</p>
              <ol className="list-decimal pl-5 space-y-1">
                <li>
                  Open the official portal at{" "}
                  <a href={OFFICIAL_ETA_PORTAL} target="_blank" rel="noreferrer" className="underline">
                    etakenya.go.ke
                  </a>
                  .
                </li>
                <li>Enter the details exactly as they appear in your answers below.</li>
                <li>Pay the government fee on the portal. eTAhelp does not collect it.</li>
                <li>Come back here and confirm once you&apos;ve submitted.</li>
              </ol>
              <p className="text-xs text-[var(--color-muted)]">
                The decision on your eTA is made by the Government of Kenya. Check its
                status on the official portal; eTAhelp can&apos;t see or change it.
              </p>
              <form action={confirmSubmittedAction}>
                <input type="hidden" name="caseId" value={caseRow.id} />
                <button className="px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium">
                  I&apos;ve submitted on the official portal
                </button>
              </form>
            </div>
          )}

          <div>
            <h2 className="font-semibold mb-3">Your answers</h2>
            {isDraft || needsCorrection ? (
              <RequirementForm
                caseId={caseRow.id}
                definition={caseRow.definition}
                initialAnswers={caseRow.answers}
                onSave={saveAnswersAction}
                onComplete={needsCorrection ? resubmitAnswersAction : completeAnswersAction}
                submitLabel={needsCorrection ? "Send back for review" : "Continue to payment"}
              />
            ) : (
              <AnswerList definition={caseRow.definition} answers={caseRow.answers} />
            )}
          </div>

          <div>
            <h2 className="font-semibold mb-3">Messages</h2>
            <MessageThread messages={messages} viewer="traveler" />
            {!closed && (
              <form action={travelerMessageAction} className="mt-3 space-y-2">
                <input type="hidden" name="caseId" value={caseRow.id} />
                <textarea
                  name="body"
                  required
                  maxLength={5000}
                  rows={3}
                  placeholder="Ask our team a question"
                  className="w-full px-3 py-2 rounded-md border border-[var(--color-muted)] text-sm"
                />
                <button className="px-3 py-1.5 rounded-md border border-[var(--color-primary)] text-sm">
                  Send
                </button>
              </form>
            )}
          </div>
        </div>

        <aside className="space-y-8">
          <div id="payment" className="space-y-3">
            <h2 className="font-semibold">Payment</h2>
            {paidOrder ? (
              <div className="space-y-2 text-sm">
                <p>Paid. Thank you.</p>
                <Link href={`/cases/${caseRow.id}/receipt`} className="text-[var(--color-primary)] underline">
                  View receipt
                </Link>
              </div>
            ) : !price ? (
              <p className="text-sm text-[var(--color-muted)]">
                Pricing for this service isn&apos;t available yet.
              </p>
            ) : (
              <>
                <p className="text-sm">
                  eTAhelp service fee:{" "}
                  <strong>{formatMoney(price.amountMinor, price.currency)}</strong>
                </p>
                <p className="text-xs text-[var(--color-muted)]">
                  Government eTA fees are paid separately on the official portal.
                </p>
                {canPay ? (
                  <Link
                    href={`/cases/${caseRow.id}/checkout`}
                    className="block text-center px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium"
                  >
                    Pay {formatMoney(price.amountMinor, price.currency)}
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled
                      className="w-full px-4 py-2 rounded-md bg-gray-200 text-gray-500 font-medium cursor-not-allowed"
                    >
                      Pay {formatMoney(price.amountMinor, price.currency)}
                    </button>
                    {!answersComplete && (
                      <p className="text-xs text-[var(--color-muted)]">
                        Answer all required questions and upload the required
                        documents to continue.
                      </p>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          <div>
            <h2 className="font-semibold mb-3">Timeline</h2>
            <CaseTimeline events={events} />
          </div>
        </aside>
      </section>
    </div>
  );
}

export default function CaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-[var(--color-muted)]">Loading case…</p>}>
      <CaseDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}
