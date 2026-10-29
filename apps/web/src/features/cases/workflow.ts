import { and, eq } from "drizzle-orm";
import { auditLogs, caseEvents, caseMessages, cases, caseStatusEnum } from "@etahelp/db";
import { db } from "@/lib/db";
import type { Permission } from "@/lib/permissions";
import {
  queueCaseNotification,
  type CaseNotice,
} from "@/features/notifications/case-notifications";

export type CaseStatus = (typeof caseStatusEnum.enumValues)[number];

/**
 * Every status change after payment goes through this table.
 * Payment-related moves (draft → awaiting_payment → in_progress) are done by
 * the order service and the Paystack webhook.
 */
export const CASE_ACTIONS = {
  start_review: {
    label: "Start review",
    from: ["in_progress", "awaiting_customer"],
    to: "under_review",
    actor: "staff",
    permission: "cases.review",
  },
  request_correction: {
    label: "Request correction",
    from: ["in_progress", "under_review"],
    to: "awaiting_customer",
    actor: "staff",
    permission: "cases.review",
    requiresNote: true,
  },
  resubmit: {
    label: "Send back for review",
    from: ["awaiting_customer"],
    to: "under_review",
    actor: "traveler",
  },
  approve_for_handoff: {
    label: "Approve: ready for official portal",
    from: ["under_review"],
    to: "ready_for_handoff",
    actor: "staff",
    permission: "cases.review",
  },
  confirm_submitted: {
    label: "I've submitted on the official portal",
    from: ["ready_for_handoff"],
    to: "handed_off",
    actor: "traveler",
  },
  complete: {
    label: "Close case",
    from: ["handed_off"],
    to: "completed",
    actor: "staff",
    permission: "cases.review",
  },
  cancel: {
    label: "Cancel case",
    from: [
      "draft",
      "awaiting_payment",
      "in_progress",
      "awaiting_customer",
      "under_review",
      "ready_for_handoff",
    ],
    to: "cancelled",
    actor: "staff",
    permission: "cases.cancel",
    requiresNote: true,
  },
} as const satisfies Record<
  string,
  {
    label: string;
    from: readonly CaseStatus[];
    to: CaseStatus;
    actor: "staff" | "traveler";
    permission?: Permission;
    requiresNote?: boolean;
  }
>;

export type CaseAction = keyof typeof CASE_ACTIONS;

export class WorkflowError extends Error {}

export function isCaseAction(value: string): value is CaseAction {
  return value in CASE_ACTIONS;
}

/** The staff permission an action needs, or null for traveler actions. */
export function actionPermission(action: CaseAction): Permission | null {
  const def = CASE_ACTIONS[action];
  return "permission" in def ? def.permission : null;
}

export function actionRequiresNote(action: CaseAction): boolean {
  const def = CASE_ACTIONS[action];
  return "requiresNote" in def && def.requiresNote;
}

/** Actions available from a status for a given kind of actor. */
export function availableActions(
  status: CaseStatus,
  actor: "staff" | "traveler",
): CaseAction[] {
  return (Object.keys(CASE_ACTIONS) as CaseAction[]).filter((key) => {
    const a = CASE_ACTIONS[key];
    return a.actor === actor && (a.from as readonly string[]).includes(status);
  });
}

/**
 * Applies a workflow action atomically: locks the case, checks the current
 * status, updates it, and records a timeline event (plus an audit log entry
 * and, where given, a message to the traveler).
 *
 * The caller is responsible for authorization: ownership for travelers, the
 * action's `permission` for staff.
 */
export async function transitionCase(input: {
  caseId: string;
  action: CaseAction;
  actorUserId: string;
  note?: string;
  metadata?: Record<string, unknown>;
}) {
  const def = CASE_ACTIONS[input.action];
  const note = input.note?.trim() ?? "";
  if (actionRequiresNote(input.action) && !note) {
    throw new WorkflowError("Please add a note explaining this action.");
  }
  if (note.length > 5000) throw new WorkflowError("Note is too long.");

  const result = await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: cases.status })
      .from(cases)
      .where(eq(cases.id, input.caseId))
      .for("update")
      .limit(1);
    if (!current) throw new WorkflowError("Case not found.");

    if (!(def.from as readonly string[]).includes(current.status)) {
      throw new WorkflowError(
        `Can't "${def.label}" while the case is ${current.status.replace(/_/g, " ")}.`,
      );
    }

    await tx
      .update(cases)
      .set({ status: def.to, updatedAt: new Date() })
      .where(and(eq(cases.id, input.caseId), eq(cases.status, current.status)));

    await tx.insert(caseEvents).values({
      caseId: input.caseId,
      actorUserId: input.actorUserId,
      eventType: input.action,
      fromStatus: current.status,
      toStatus: def.to,
      metadata: input.metadata ?? {},
    });

    if (note) {
      await tx.insert(caseMessages).values({
        caseId: input.caseId,
        authorUserId: input.actorUserId,
        authorRole: def.actor,
        kind: input.action === "request_correction" ? "correction_request" : "message",
        body: note,
      });
    }

    if (def.actor === "staff") {
      await tx.insert(auditLogs).values({
        actorUserId: input.actorUserId,
        action: `case.${input.action}`,
        targetType: "case",
        targetId: input.caseId,
        metadata: { from: current.status, to: def.to },
      });
    }

    return { from: current.status, to: def.to };
  });

  // Only after the transaction has committed.
  const notice = NOTICE_FOR_ACTION[input.action];
  if (notice) queueCaseNotification(input.caseId, notice);

  return result;
}

const NOTICE_FOR_ACTION: Record<CaseAction, CaseNotice | null> = {
  start_review: null,
  request_correction: "request_correction",
  resubmit: "resubmit",
  approve_for_handoff: "approve_for_handoff",
  confirm_submitted: "confirm_submitted",
  complete: "complete",
  cancel: "cancel",
};
