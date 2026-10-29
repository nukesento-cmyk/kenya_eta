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
import { getLatestRefundForCase } from "@/features/refunds/service";
import {
  assignAction,
  assignToAction,
  refundAction,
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

  const [events, messages, travelerEmail, assigneeEmail, paidOrder, docs, refund, assignable] =
    await Promise.all([
      listCaseEvents(c.id),
      canReadMessages ? listCaseMessages(c.id, { includeInternal: true }) : Promise.resolve([]),
      getProfileEmail(c.ownerUserId),
      getProfileEmail(c.assignedToUserId),
      getPaidOrderForCase(c.id),
      canDocs ? listDocumentsForCase(c.id) : Promise.resolve([]),
      getLatestRefundForCase(c.id),
      canAssign ? listAssignableStaff() : Promise.resolve([]),
    ]);
  const refundOpen = !!refund && refund.status !== "failed";

  const actions = availableActions(c.status, "staff").filter((a) => {
    const permission = actionPermission(a);
    return !!permission && roleHas(role, permission);
  });
  const assignedToMe = c.assignedToUserId === user.id;

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Case ${c.id.slice(0, 8)}`}
        description={`${travelerEmail ?? "Unknown traveler"} · ${c.serviceName ?? "No service tier"}`}
        action={<StatusBadge status={c.status} />}
      />

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-8">
          <div>
            <h2 className="font-semibold mb-3">Answers</h2>
            {canAnswers ? (
              <AnswerList definition={c.definition} answers={c.answers} />
            ) : (
              <p className="text-sm text-[var(--color-muted-fg)]">
                Your role can&apos;t see questionnaire answers.
              </p>
            )}
          </div>

          <div>
            <h2 className="font-semibold mb-3">Documents</h2>
            {!canDocs ? (
              <p className="text-sm text-[var(--color-muted-fg)]">
                Your role can&apos;t open traveler documents.
              </p>
            ) : docs.length === 0 ? (
              <p className="text-sm text-[var(--color-muted-fg)]">No documents uploaded.</p>
            ) : (
              <ul className="text-sm space-y-1">
                {docs.map((d) => (
                  <li key={d.id}>
                    {/* Each click is logged in the audit log. */}
                    <a href={`/admin/documents/${d.id}`} target="_blank" rel="noreferrer" className="underline">
                      {d.originalName}
                    </a>{" "}
                    <span className="text-[var(--color-muted-fg)]">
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

          <div>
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
                  className="w-full px-3 py-2 rounded-md border border-[var(--color-muted)] text-sm"
                />
                <div className="flex items-center justify-between">
                  <label className="text-xs flex items-center gap-2">
                    <input type="checkbox" name="internal" /> Internal note (staff only)
                  </label>
                  <button className="px-3 py-1.5 rounded-md border border-[var(--color-primary)] text-sm">
                    Send
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <aside className="space-y-6">
          <div className="space-y-2 text-sm">
            <h2 className="font-semibold">Details</h2>
            <p>Payment: {paidOrder ? `paid (${paidOrder.reference})` : "not paid"}</p>
            {refund && (
              <p>
                Refund: {refund.status.replace(/_/g, " ")}
                {refund.status === "needs_attention" &&
                  " — Paystack needs the customer's account details; finish it in the Paystack dashboard"}
                {refund.status === "failed" && refund.lastError && ` (${refund.lastError})`}
              </p>
            )}
            {canRefund && paidOrder && !refundOpen && (
              <form action={refundAction} className="space-y-2 pt-2">
                <input type="hidden" name="caseId" value={c.id} />
                <textarea
                  name="reason"
                  required
                  maxLength={2000}
                  rows={2}
                  placeholder="Reason for refund (internal)"
                  className="w-full px-3 py-2 rounded-md border border-[var(--color-muted)] text-sm"
                />
                <button className="w-full px-3 py-2 rounded-md border border-red-300 text-red-700 text-sm font-medium">
                  Refund the full service fee
                </button>
                <p className="text-xs text-[var(--color-muted-fg)]">
                  Doesn&apos;t change the case status. Cancel the case separately if needed.
                </p>
              </form>
            )}
            <p>Assigned: {assigneeEmail ?? "nobody"}</p>
            {canAssign ? (
              <form action={assignToAction} className="flex gap-2 pt-1">
                <input type="hidden" name="caseId" value={c.id} />
                <select
                  name="assignee"
                  aria-label="Assign to"
                  defaultValue={c.assignedToUserId ?? ""}
                  className="app-input !min-h-9 !py-1 text-xs"
                >
                  <option value="">Unassigned</option>
                  {assignable.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.fullName ? `${s.fullName} (${s.email})` : s.email}
                      {s.userId === user.id ? " — me" : ""}
                    </option>
                  ))}
                </select>
                <button className="btn-secondary !min-h-9 !px-3 text-xs">Assign</button>
              </form>
            ) : canReview && (
              <form action={assignAction}>
                <input type="hidden" name="caseId" value={c.id} />
                {assignedToMe && <input type="hidden" name="unassign" value="1" />}
                <button className="text-xs underline">
                  {assignedToMe ? "Unassign me" : "Assign to me"}
                </button>
              </form>
            )}
          </div>

          <div className="space-y-3">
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
                      className="w-full px-3 py-2 rounded-md border border-[var(--color-muted)] text-sm"
                    />
                  )}
                  {a === "cancel" && paidOrder && (
                    <p className="text-xs text-amber-700">
                      This case is paid. Cancelling doesn&apos;t refund it — use
                      &quot;Refund the full service fee&quot; above if a refund is due.
                    </p>
                  )}
                  <button
                    className={`w-full px-3 py-2 rounded-md text-sm font-medium ${
                      a === "cancel"
                        ? "border border-red-300 text-red-700"
                        : "bg-[var(--color-primary)] text-[var(--color-primary-fg)]"
                    }`}
                  >
                    {def.label}
                  </button>
                </form>
              );
            })}
          </div>

          <div>
            <h2 className="font-semibold mb-3">Timeline</h2>
            <CaseTimeline events={events} />
          </div>

          <Link href="/admin/cases" className="block text-sm underline">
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
