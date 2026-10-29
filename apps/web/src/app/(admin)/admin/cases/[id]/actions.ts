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
import { assignCase } from "@/features/admin/cases";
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
    metadata: unassign ? {} : { assignedTo: user.id },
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
