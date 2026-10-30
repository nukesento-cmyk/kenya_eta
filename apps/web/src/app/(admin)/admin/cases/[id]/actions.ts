"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auditLogs } from "@etahelp/db";
import { db } from "@/lib/db";
import { requireStaffWithRole } from "@/lib/auth";
import { roleHas } from "@/lib/permissions";
import { getCaseForStaff } from "@/features/cases/service";
import {
  WorkflowError,
  actionPermission,
  isCaseAction,
  transitionCase,
} from "@/features/cases/workflow";
import { MessageError, postCaseMessage } from "@/features/cases/messages";
import { assignCase, listAssignableStaff } from "@/features/admin/cases";
import { queueCaseNotification } from "@/features/notifications/case-notifications";
import { RefundError, requestRefund } from "@/features/refunds/service";

// Refresh the page's data before returning to it; see the traveler actions.
function back(caseId: string, error?: string): never {
  revalidatePath(`/admin/cases/${caseId}`);
  revalidatePath(`/cases/${caseId}`);
  redirect(
    `/admin/cases/${caseId}${error ? `?error=${encodeURIComponent(error)}` : ""}`,
  );
}

export async function staffCaseAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const action = String(formData.get("action") ?? "");
  const note = String(formData.get("note") ?? "");

  const { user, role } = await requireStaffWithRole("cases.view");
  if (!isCaseAction(action)) back(caseId, "Unknown action");
  const permission = actionPermission(action); // null = traveler-only action
  if (!permission || !roleHas(role, permission)) {
    back(caseId, "You don't have permission for that action.");
  }
  if (!(await getCaseForStaff(caseId))) back(caseId, "Case not found");

  try {
    await transitionCase({ caseId, action, actorUserId: user.id, note });
  } catch (err) {
    if (err instanceof WorkflowError) back(caseId, err.message);
    throw err;
  }
  back(caseId);
}

export async function staffMessageAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const body = String(formData.get("body") ?? "");
  const internal = formData.get("internal") === "on";

  const { user } = await requireStaffWithRole("messages.write");
  if (!(await getCaseForStaff(caseId))) back(caseId, "Case not found");

  try {
    await postCaseMessage({
      caseId,
      authorUserId: user.id,
      authorRole: "staff",
      body,
      internal,
    });
  } catch (err) {
    if (err instanceof MessageError) back(caseId, err.message);
    throw err;
  }
  back(caseId);
}

export async function assignAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const unassign = formData.get("unassign") === "1";

  const { user } = await requireStaffWithRole("cases.review");
  if (!(await getCaseForStaff(caseId))) back(caseId, "Case not found");

  await assignCase(caseId, unassign ? null : user.id);
  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: unassign ? "case.unassigned" : "case.assigned",
    targetType: "case",
    targetId: caseId,
    metadata: unassign ? {} : { assignedTo: user.id, assignedToEmail: user.email ?? null },
  });
  back(caseId);
}

export async function refundAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const reason = String(formData.get("reason") ?? "");

  const { user } = await requireStaffWithRole("payments.refund");
  if (!(await getCaseForStaff(caseId))) back(caseId, "Case not found");

  try {
    await requestRefund({ caseId, actorUserId: user.id, reason });
  } catch (err) {
    if (err instanceof RefundError) back(caseId, err.message);
    throw err;
  }
  back(caseId);
}

/** Admins: assign the case to any staff member who can review, or nobody. */
export async function assignToAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const assignee = String(formData.get("assignee") ?? "");

  const { user } = await requireStaffWithRole("cases.assign");
  const current = await getCaseForStaff(caseId);
  if (!current) back(caseId, "Case not found");
  if ((current.assignedToUserId ?? "") === assignee) back(caseId);

  let assigneeEmail: string | null = null;
  if (assignee) {
    const target = (await listAssignableStaff()).find((s) => s.userId === assignee);
    if (!target) back(caseId, "That person can't be assigned cases. Only admins and reviewers can.");
    assigneeEmail = target.email;
  }

  await assignCase(caseId, assignee || null);
  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: assignee ? "case.assigned" : "case.unassigned",
    targetType: "case",
    targetId: caseId,
    metadata: assignee ? { assignedTo: assignee, assignedToEmail: assigneeEmail } : {},
  });
  // Tell the new assignee, unless they assigned it to themselves.
  if (assignee && assignee !== user.id) queueCaseNotification(caseId, "case_assigned");
  back(caseId);
}

/** Refunds a duplicate payment (money received on a checkout that wasn't used). */
export async function refundDuplicateAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const orderId = String(formData.get("orderId") ?? "");

  const { user } = await requireStaffWithRole("payments.refund");
  if (!(await getCaseForStaff(caseId))) back(caseId, "Case not found");

  try {
    await requestRefund({ caseId, actorUserId: user.id, reason: "Duplicate payment", orderId });
  } catch (err) {
    if (err instanceof RefundError) back(caseId, err.message);
    throw err;
  }
  back(caseId);
}
