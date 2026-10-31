import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { validateAnswers } from "@etahelp/validation";
import { requireUser } from "@/lib/auth";
import { caseStatusLabel } from "@/lib/case-status";
import { workflowFor, OVERVIEW_ID, REVIEW_ID } from "@/lib/workflow/config";
import { computeWorkflow, firstIncompleteStep } from "@/lib/workflow/state";
import { StatusBadge } from "@/components/status-badge";
import { CaseTimeline } from "@/components/case-timeline";
import { MessageThread } from "@/components/message-thread";
import { CaseWorkspace } from "@/components/workspace/case-workspace";
import { TravelerPanel } from "@/components/org/traveler-panel";
import {
  isDocumentAuthorized,
  listCaseEvents,
  listDocumentsForCase,
} from "@/features/cases/service";
import { listCaseMessages } from "@/features/cases/messages";
import { getCheckoutState } from "@/features/orders/service";
import { listMembers } from "@/features/org/organizations";
import {
  completeAnswersAction,
  confirmSubmittedAction,
  requestTravelerConfirmationAction,
  requestTravelerUploadsAction,
  setOrgAssigneeAction,
  resubmitAnswersAction,
  saveAnswersAction,
  travelerMessageAction,
} from "./actions";
import { PageLoader } from "@/components/approval-loader";

/** Official government portal. eTAhelp never submits on the traveler's behalf. */
const OFFICIAL_ETA_PORTAL = "https://www.etakenya.go.ke";

const STATUS_HELP: Record<string, string> = {
  draft: "Work through each section at your own pace. Everything is saved as you go, and you pay only when it's all complete.",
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
  return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(amountMinor / 100);
}

async function CaseDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; step?: string }>;
}) {
  await connection();
  const [{ id }, { error, step }] = await Promise.all([params, searchParams]);
  const user = await requireUser();
  // A malformed id can't be a case: show "not found" rather than a database error.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();

  const state = await getCheckoutState(id, user.id);
  if (!state) notFound();
  const { caseRow, price, paidOrder, canPay, traveler, blockedReason } = state;
  const [events, messages, docs, validation, members] = await Promise.all([
    listCaseEvents(caseRow.id),
    listCaseMessages(caseRow.id, { includeInternal: false }),
    listDocumentsForCase(caseRow.id),
    validateAnswers(caseRow.definition, caseRow.answers, {
      caseId: caseRow.id,
      fileLookup: { isAuthorizedForCase: isDocumentAuthorized },
    }),
    caseRow.organizationId ? listMembers(caseRow.organizationId) : Promise.resolve([]),
  ]);

  const status = caseRow.status;
  const mode =
    status === "draft" && !paidOrder ? "draft" : status === "awaiting_customer" ? "correction" : "locked";
  const closed = status === "completed" || status === "cancelled";
  const latestCorrection = [...messages].reverse().find((m) => m.kind === "correction_request");

  const workflow = computeWorkflow(
    workflowFor(caseRow.serviceCode),
    caseRow.definition,
    caseRow.answers,
    validation.issues,
  );
  const started = Object.keys(caseRow.answers).length > 0;
  const nextStep = firstIncompleteStep(workflow);
  // A business case that's complete but waiting on the traveler: the next
  // action (asking them to confirm) is on the overview, not the review.
  const initialStep =
    step ??
    (mode === "draft" && started ? (traveler && blockedReason && nextStep === REVIEW_ID ? OVERVIEW_ID : nextStep) : OVERVIEW_ID);

  const overview = (
    <div className="space-y-8 text-sm leading-6">
      {error && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          {error}
        </p>
      )}
      <p className="text-base">{STATUS_HELP[status]}</p>

      {traveler && (
        <TravelerPanel
          caseId={caseRow.id}
          traveler={traveler}
          answers={caseRow.answers}
          status={status}
          answersComplete={validation.valid}
          action={requestTravelerConfirmationAction}
          uploadAction={requestTravelerUploadsAction}
          members={members.map((m) => ({ userId: m.userId, label: m.fullName ? `${m.fullName} (${m.email})` : m.email }))}
          assigneeUserId={caseRow.orgAssigneeUserId}
          assignAction={setOrgAssigneeAction}
        />
      )}

      {mode === "correction" && latestCorrection && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-5">
          <p className="font-semibold text-amber-900">Changes requested</p>
          <p className="mt-1 whitespace-pre-wrap text-amber-900">{latestCorrection.body}</p>
          <p className="mt-3 text-xs text-amber-800">
            Open the sections that need changing from the list on the left, then send your
            case back from Review &amp; confirmation.
          </p>
        </div>
      )}

      {status === "ready_for_handoff" && (
        <div className="space-y-3 rounded-xl border border-[var(--color-primary)] p-5">
          <p className="font-semibold">Next: submit on the official Kenya eTA portal</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Open the official portal at{" "}
              <a href={OFFICIAL_ETA_PORTAL} target="_blank" rel="noreferrer" className="underline">
                etakenya.go.ke
              </a>
              .
            </li>
            <li>Enter the details exactly as they appear in your sections.</li>
            <li>Pay the government fee on the portal. eTAhelp does not collect it.</li>
            <li>Come back here and confirm once you&apos;ve submitted.</li>
          </ol>
          <p className="text-xs text-[var(--color-muted-fg)]">
            The decision on your eTA is made by the Government of Kenya. Check its status on the
            official portal; eTAhelp can&apos;t see or change it.
          </p>
          <form action={confirmSubmittedAction}>
            <input type="hidden" name="caseId" value={caseRow.id} />
            <button className="btn-primary">I&apos;ve submitted on the official portal</button>
          </form>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--app-line)] p-4">
          <p className="text-xs uppercase tracking-wider text-[var(--color-muted-fg)]">Payment</p>
          {paidOrder ? (
            <p className="mt-1">
              {paidOrder.status === "invoiced" ? "On your organisation's invoice" : "Paid"} ·{" "}
              <Link href={`/cases/${caseRow.id}/receipt`} className="text-[var(--color-primary)] underline">
                {paidOrder.status === "invoiced" ? "View details" : "View receipt"}
              </Link>
            </p>
          ) : price ? (
            <p className="mt-1">
              Service fee {formatMoney(price.amountMinor, price.currency)}
              {"percentOff" in price && price.percentOff > 0 && (
                <span className="text-[var(--app-green-ink)]"> (volume price, {price.percentOff}% off)</span>
              )}
              {status === "awaiting_payment" && canPay && (
                <>
                  {" · "}
                  <Link href={`/cases/${caseRow.id}/checkout`} className="text-[var(--color-primary)] underline">
                    Pay {formatMoney(price.amountMinor, price.currency)}
                  </Link>
                </>
              )}
            </p>
          ) : (
            <p className="mt-1 text-[var(--color-muted-fg)]">Pricing isn&apos;t available yet.</p>
          )}
        </div>
        <div className="rounded-xl border border-[var(--app-line)] p-4">
          <p className="text-xs uppercase tracking-wider text-[var(--color-muted-fg)]">Progress</p>
          <p className="mt-1">
            {workflow.completedSteps} of {workflow.totalSteps} sections complete
          </p>
        </div>
      </div>

      <div>
        <h2 className="mb-3 font-semibold">Messages</h2>
        <MessageThread messages={messages} viewer="traveler" />
        {!closed && (
          <form action={travelerMessageAction} className="mt-3 space-y-2">
            <input type="hidden" name="caseId" value={caseRow.id} />
            <textarea name="body" required maxLength={5000} rows={3}
              placeholder="Ask our team a question" aria-label="Message to our team" className="app-input" />
            <button className="btn-secondary">Send</button>
          </form>
        )}
      </div>

      <div>
        <h2 className="mb-3 font-semibold">Timeline</h2>
        <CaseTimeline events={events} />
      </div>
    </div>
  );

  return (
    <CaseWorkspace
      caseId={caseRow.id}
      caseTitle={traveler ? `Kenya eTA · ${traveler.fullName}` : "Kenya eTA"}
      backLink={traveler ? { href: "/org/cases", label: "Back to organisation cases" } : undefined}
      serviceCode={caseRow.serviceCode}
      statusLabel={caseStatusLabel(status)}
      statusBadge={<StatusBadge status={status} />}
      definition={caseRow.definition}
      initialAnswers={caseRow.answers}
      initialStep={initialStep}
      documents={Object.fromEntries(docs.map((d) => [d.id, { name: d.originalName }]))}
      mode={mode}
      overview={overview}
      payment={
        price
          ? {
              amount: formatMoney(price.amountMinor, price.currency),
              canPay,
              paid: !!paidOrder,
              checkoutHref: `/cases/${caseRow.id}/checkout`,
              receiptHref: `/cases/${caseRow.id}/receipt`,
              note: blockedReason,
            }
          : null
      }
      saveAction={saveAnswersAction}
      submitAction={mode === "correction" ? resubmitAnswersAction : completeAnswersAction}
    />
  );
}

export default function CaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; step?: string }>;
}) {
  return (
    <Suspense fallback={<PageLoader label="Preparing your application…" />}>
      <CaseDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}
