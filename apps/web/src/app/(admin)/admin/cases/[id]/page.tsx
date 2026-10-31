import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaffWithRole } from "@/lib/auth";
import { roleHas } from "@/lib/permissions";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { CaseTimeline } from "@/components/case-timeline";
import { AnswerList } from "@/components/answer-list";
import { MessageThread } from "@/components/message-thread";
import {
  getCaseForStaff,
  listCaseEvents,
  listDocumentsForCase,
} from "@/features/cases/service";
import { listCaseMessages } from "@/features/cases/messages";
import {
  actionPermission,
  actionRequiresNote,
  availableActions,
  CASE_ACTIONS,
} from "@/features/cases/workflow";
import { getProfileEmail, listAssignableStaff } from "@/features/admin/cases";
import { getPaidOrderForCase } from "@/features/orders/service";
import { getCaseTraveler } from "@/features/org/cases";
import { removeFromInvoiceAction } from "@/app/(admin)/admin/organizations/actions";
import { consentCovers } from "@/lib/org/consent";
import { formatWhen } from "@/lib/format-when";
import { getLatestRefundForCase, listDuplicatePayments } from "@/features/refunds/service";
import {
  assignAction,
  assignToAction,
  refundAction,
  refundDuplicateAction,
  staffCaseAction,
  staffMessageAction,
} from "./actions";

async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const { user, role } = await requireStaffWithRole("cases.view");

  const c = await getCaseForStaff(id);
  if (!c) notFound();

  const canAnswers = roleHas(role, "cases.answers");
  const canDocs = roleHas(role, "documents.view");
  const canReadMessages = roleHas(role, "messages.view");
  const canMessage = roleHas(role, "messages.write");
  const canReview = roleHas(role, "cases.review");
  const canRefund = roleHas(role, "payments.refund");
  const canAssign = roleHas(role, "cases.assign");

  const [events, messages, travelerEmail, assigneeEmail, paidOrder, docs, refund, assignable, duplicates, orgTraveler] =
    await Promise.all([
      listCaseEvents(c.id),
      canReadMessages ? listCaseMessages(c.id, { includeInternal: true }) : Promise.resolve([]),
      getProfileEmail(c.ownerUserId),
      getProfileEmail(c.assignedToUserId),
      getPaidOrderForCase(c.id),
      canDocs ? listDocumentsForCase(c.id) : Promise.resolve([]),
      getLatestRefundForCase(c.id),
      canAssign ? listAssignableStaff() : Promise.resolve([]),
      roleHas(role, "payments.view") ? listDuplicatePayments(c.id) : Promise.resolve([]),
      c.organizationId ? getCaseTraveler(c.id) : Promise.resolve(null),
    ]);
  const refundOpen = !!refund && refund.status !== "failed";

  const actions = availableActions(c.status, "staff").filter((a) => {
    const permission = actionPermission(a);
    return !!permission && roleHas(role, permission);
  });
  const assignedToMe = c.assignedToUserId === user.id;

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title={`Case ${c.id.slice(0, 8)}`}
        description={`${travelerEmail ?? "Unknown traveler"} · ${c.serviceName ?? "No service tier"}`}
        action={<StatusBadge status={c.status} />}
      />

      {error && (
        <p role="alert" className="text-sm text-red-700 break-words">
          {error}
        </p>
      )}

      {/* Phones: the side column comes after everything else, so offer shortcuts. */}
      <nav aria-label="On this case" className="-mt-2 flex gap-2 overflow-x-auto pb-1 md:hidden">
        {[
          ["#case-actions", "Actions"],
          ["#case-answers", "Answers"],
          ["#case-documents", "Documents"],
          ["#case-messages", "Messages"],
          ["#case-timeline", "Timeline"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="btn-secondary shrink-0 !min-h-10 !px-3.5">
            {label}
          </a>
        ))}
      </nav>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
        <div className="md:col-span-2 space-y-6 sm:space-y-8 min-w-0">
          <div id="case-answers" className="scroll-mt-20">
            <h2 className="font-semibold mb-3">Answers</h2>
            {canAnswers ? (
              <AnswerList definition={c.definition} answers={c.answers} />
            ) : (
              <p className="text-sm text-[var(--color-muted-fg)]">
                Your role can&apos;t see questionnaire answers.
              </p>
            )}
          </div>

          <div id="case-documents" className="scroll-mt-20">
            <h2 className="font-semibold mb-3">Documents</h2>
            {!canDocs ? (
              <p className="text-sm text-[var(--color-muted-fg)]">
                Your role can&apos;t open traveler documents.
              </p>
            ) : docs.length === 0 ? (
              <p className="text-sm text-[var(--color-muted-fg)]">No documents uploaded.</p>
            ) : (
              <ul className="text-sm space-y-2.5 sm:space-y-1.5">
                {docs.map((d) => (
                  <li key={d.id} className="break-words">
                    {/* Each click is logged in the audit log. */}
                    <a
                      href={`/admin/documents/${d.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline break-words"
                    >
                      {d.originalName}
                    </a>{" "}
                    <span className="text-[var(--color-muted-fg)] whitespace-nowrap">
                      · {d.status.replace(/_/g, " ")} · {Math.ceil(d.sizeBytes / 1024)} KB
                    </span>
                  </li>
                ))}
                <li className="text-xs text-[var(--color-muted-fg)]">
                  Opening a document is recorded in the audit log.
                </li>
              </ul>
            )}
          </div>

          <div id="case-messages" className="scroll-mt-20">
            <h2 className="font-semibold mb-3">Messages</h2>
            {canReadMessages ? (
              <MessageThread messages={messages} viewer="staff" />
            ) : (
              <p className="text-sm text-[var(--color-muted-fg)]">
                Your role can&apos;t read case messages.
              </p>
            )}
            {canMessage && (
              <form action={staffMessageAction} className="mt-3 space-y-2">
                <input type="hidden" name="caseId" value={c.id} />
                <textarea
                  name="body"
                  required
                  maxLength={5000}
                  rows={3}
                  placeholder="Write to the traveler, or tick 'internal note'"
                  className="app-input py-2.5"
                />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-0 sm:text-xs">
                    <input type="checkbox" name="internal" className="size-4" /> Internal note (staff only)
                  </label>
                  <button className="btn-secondary w-full sm:w-auto">Send</button>
                </div>
              </form>
            )}
          </div>
        </div>

        <aside className="space-y-6 min-w-0">
          {orgTraveler && (
            <div className="space-y-1.5 rounded-lg border border-[var(--app-line)] p-3 text-sm">
              <p className="text-xs uppercase tracking-wider text-[var(--color-muted-fg)]">Business case</p>
              <p>
                {roleHas(role, "organizations.view") ? (
                  <Link href={`/admin/organizations/${orgTraveler.organizationId}`} className="font-medium underline">
                    {orgTraveler.organizationName}
                  </Link>
                ) : (
                  <span className="font-medium">{orgTraveler.organizationName}</span>
                )}
                {orgTraveler.organizationSuspended && <span className="text-amber-800"> · paused</span>}
              </p>
              <p className="break-words">
                For {orgTraveler.fullName} <span className="break-all text-[var(--color-muted-fg)]">({orgTraveler.email})</span>
              </p>
              <p className="text-[var(--color-muted-fg)]">
                {consentCovers(orgTraveler, c.answers)
                  ? `Traveler confirmed${orgTraveler.consentRespondedAt ? ` ${formatWhen(orgTraveler.consentRespondedAt)}` : ""}`
                  : orgTraveler.consentStatus === "confirmed"
                    ? "Confirmed earlier, but the answers have changed since"
                    : orgTraveler.consentStatus === "pending"
                      ? "Waiting for the traveler to confirm"
                      : orgTraveler.consentStatus === "declined"
                        ? "Traveler said something isn't right"
                        : "Traveler not asked to confirm yet"}
              </p>
              <p className="text-xs text-[var(--color-muted-fg)]">Messages go to the organisation member who started the case.</p>
            </div>
          )}

          <div className="space-y-2 text-sm">
            <h2 className="font-semibold">Details</h2>
            <p className="break-words">
              Payment:{" "}
              {paidOrder
                ? paidOrder.status === "invoiced"
                  ? "on the organisation's monthly invoice"
                  : `paid (${paidOrder.reference})`
                : "not paid"}
            </p>
            {refund && (
              <p className="break-words">
                Refund: {refund.status.replace(/_/g, " ")}
                {refund.status === "needs_attention" &&
                  " — Paystack needs the customer's account details; finish it in the Paystack dashboard"}
                {refund.status === "failed" && refund.lastError && ` (${refund.lastError})`}
              </p>
            )}
            {canRefund && paidOrder?.status === "invoiced" && (
              <form action={removeFromInvoiceAction} className="space-y-2 pt-2">
                <input type="hidden" name="caseId" value={c.id} />
                <input type="hidden" name="orderId" value={paidOrder.id} />
                <textarea
                  name="reason"
                  required
                  minLength={3}
                  maxLength={1000}
                  rows={2}
                  placeholder="Reason (internal)"
                  aria-label="Reason for taking the case off the invoice"
                  className="app-input py-2.5"
                />
                <button className="btn-secondary w-full !border-red-300 !text-red-700">Take off this month&apos;s invoice (no charge)</button>
                <p className="text-xs text-[var(--color-muted-fg)]">
                  Only while the invoice is open. Once issued, adjust it by hand.
                </p>
              </form>
            )}
            {canRefund && paidOrder?.status === "paid" && !refundOpen && (
              <form action={refundAction} className="space-y-2 pt-2">
                <input type="hidden" name="caseId" value={c.id} />
                <textarea
                  name="reason"
                  required
                  maxLength={2000}
                  rows={2}
                  placeholder="Reason for refund (internal)"
                  className="app-input py-2.5"
                />
                <button className="btn-secondary w-full !border-red-300 !text-red-700">
                  Refund the full service fee
                </button>
                <p className="text-xs text-[var(--color-muted-fg)]">
                  Doesn&apos;t change the case status. Cancel the case separately if needed.
                </p>
              </form>
            )}
            {duplicates.length > 0 && (
              <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/60 p-3">
                <p className="font-medium text-amber-900">Duplicate payments</p>
                <p className="text-xs text-amber-900">
                  The traveler paid more than once. Refund each extra payment; the case itself is unaffected.
                </p>
                <ul className="space-y-2">
                  {duplicates.map((d) => (
                    <li key={d.orderId} className="space-y-1 text-xs">
                      <p className="break-all font-mono">{d.reference}</p>
                      <p>
                        {new Intl.NumberFormat("en-KE", { style: "currency", currency: d.currency }).format(d.amountMinor / 100)}
                        {" · "}
                        {d.status === "refunded"
                          ? "refunded"
                          : d.refundStatus && d.refundStatus !== "failed"
                            ? `refund ${d.refundStatus.replace(/_/g, " ")}`
                            : "not refunded yet"}
                      </p>
                      {canRefund && d.status === "cancelled" && (!d.refundStatus || d.refundStatus === "failed") && (
                        <form action={refundDuplicateAction}>
                          <input type="hidden" name="caseId" value={c.id} />
                          <input type="hidden" name="orderId" value={d.orderId} />
                          <button className="btn-secondary w-full !min-h-10 !border-red-300 !text-red-700 sm:w-auto sm:!min-h-8 sm:!px-2 sm:text-xs">
                            Refund this duplicate payment
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="break-words">Assigned: {assigneeEmail ?? "nobody"}</p>
            {canAssign ? (
              <form action={assignToAction} className="flex flex-col gap-2 pt-1 sm:flex-row">
                <input type="hidden" name="caseId" value={c.id} />
                <select
                  name="assignee"
                  aria-label="Assign to"
                  defaultValue={c.assignedToUserId ?? ""}
                  className="app-input w-full sm:flex-1 sm:min-w-0 sm:!min-h-9 sm:!py-1 sm:text-xs"
                >
                  <option value="">Unassigned</option>
                  {assignable.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.fullName ? `${s.fullName} (${s.email})` : s.email}
                      {s.userId === user.id ? " — me" : ""}
                    </option>
                  ))}
                </select>
                <button className="btn-secondary w-full sm:w-auto sm:!min-h-9 sm:!px-3 sm:text-xs">
                  Assign
                </button>
              </form>
            ) : canReview && (
              <form action={assignAction}>
                <input type="hidden" name="caseId" value={c.id} />
                {assignedToMe && <input type="hidden" name="unassign" value="1" />}
                <button className="btn-secondary mt-1 w-full sm:mt-0 sm:w-auto sm:!min-h-0 sm:!border-0 sm:!bg-transparent sm:!p-0 sm:text-xs sm:underline">
                  {assignedToMe ? "Unassign me" : "Assign to me"}
                </button>
              </form>
            )}
          </div>

          <div id="case-actions" className="scroll-mt-20 space-y-3">
            <h2 className="font-semibold">Actions</h2>
            {actions.length === 0 && (
              <p className="text-sm text-[var(--color-muted-fg)]">
                Nothing for staff to do in this status.
              </p>
            )}
            {actions.map((a) => {
              const def = CASE_ACTIONS[a];
              const needsNote = actionRequiresNote(a);
              return (
                <form key={a} action={staffCaseAction} className="space-y-2">
                  <input type="hidden" name="caseId" value={c.id} />
                  <input type="hidden" name="action" value={a} />
                  {needsNote && (
                    <textarea
                      name="note"
                      required
                      maxLength={5000}
                      rows={3}
                      placeholder={
                        a === "request_correction"
                          ? "What should the traveler fix? They will see this."
                          : "Reason (the traveler will see this)"
                      }
                      className="app-input py-2.5"
                    />
                  )}
                  {a === "cancel" && paidOrder && (
                    <p className="text-xs text-amber-700">
                      This case is paid. Cancelling doesn&apos;t refund it — use
                      &quot;Refund the full service fee&quot; above if a refund is due.
                    </p>
                  )}
                  <button className={`w-full ${a === "cancel" ? "btn-secondary !border-red-300 !text-red-700" : "btn-primary"}`}>
                    {def.label}
                  </button>
                </form>
              );
            })}
          </div>

          <div id="case-timeline" className="scroll-mt-20">
            <h2 className="font-semibold mb-3">Timeline</h2>
            <CaseTimeline events={events} />
          </div>

          <Link href="/admin/cases" className="inline-flex min-h-11 items-center text-sm underline sm:min-h-0">
            Back to queue
          </Link>
        </aside>
      </section>
    </div>
  );
}

export default function AdminCaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading case…</p>}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}