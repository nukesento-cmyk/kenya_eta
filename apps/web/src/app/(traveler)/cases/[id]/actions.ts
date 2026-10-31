"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  getCaseForUser,
  saveAnswers,
  isDocumentAuthorized,
} from "@/features/cases/service";
import { WorkflowError, transitionCase } from "@/features/cases/workflow";
import { MessageError, postCaseMessage } from "@/features/cases/messages";
import { OrgError } from "@/features/org/organizations";
import { requestTravelerConfirmation, setOrgCaseAssignee } from "@/features/org/cases";
import { requestTravelerUploads } from "@/features/org/traveler-uploads";
import { validateAnswers } from "@etahelp/validation";

async function validateAgainstCase(
  definition: import("@etahelp/validation").RequirementDefinition,
  caseId: string,
  answers: Record<string, unknown>,
) {
  return validateAnswers(definition, answers, {
    caseId,
    fileLookup: {
      isAuthorizedForCase: isDocumentAuthorized,
    },
  });
}

// Redirecting to the page the action came from would otherwise reuse the
// browser's cached copy and show stale data. Refresh it first.
function back(caseId: string, error?: string, step?: string): never {
  revalidatePath(`/cases/${caseId}`);
  const q = new URLSearchParams();
  if (step) q.set("step", step);
  if (error) q.set("error", error);
  const qs = q.toString();
  redirect(`/cases/${caseId}${qs ? `?${qs}` : ""}`);
}

/** The traveler buttons live on the overview: come back to it, not to the first section. */
const backToOverview = (caseId: string, error?: string): never => back(caseId, error, "overview");

export async function saveAnswersAction(
  caseId: string,
  answers: Record<string, unknown>,
) {
  const user = await requireUser();
  const row = await getCaseForUser(caseId, user.id);
  if (!row) throw new Error("Case not found");

  const result = await validateAgainstCase(row.definition, caseId, answers);
  const saved = await saveAnswers(caseId, user.id, result.answers);
  if (!saved) throw new Error("This case can no longer be edited.");
  return { valid: result.valid, issues: result.issues };
}

/** Draft cases: save complete answers, then go to payment on the case page. */
export async function completeAnswersAction(
  caseId: string,
  answers: Record<string, unknown>,
) {
  const user = await requireUser();
  const row = await getCaseForUser(caseId, user.id);
  if (!row) throw new Error("Case not found");

  const result = await validateAgainstCase(row.definition, caseId, answers);
  if (!result.valid) {
    return { valid: false, issues: result.issues };
  }

  await saveAnswers(caseId, user.id, result.answers);
  back(caseId);
}

/** After a correction request: save the fixed answers and send back for review. */
export async function resubmitAnswersAction(
  caseId: string,
  answers: Record<string, unknown>,
) {
  const user = await requireUser();
  const row = await getCaseForUser(caseId, user.id);
  if (!row) throw new Error("Case not found");

  const result = await validateAgainstCase(row.definition, caseId, answers);
  if (!result.valid) {
    return { valid: false, issues: result.issues };
  }

  await saveAnswers(caseId, user.id, result.answers);
  try {
    await transitionCase({ caseId, action: "resubmit", actorUserId: user.id });
  } catch (err) {
    if (err instanceof WorkflowError) back(caseId, err.message);
    throw err;
  }
  back(caseId);
}

/** The traveler confirms they submitted on the official Kenya eTA portal. */
export async function confirmSubmittedAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const user = await requireUser();
  if (!(await getCaseForUser(caseId, user.id))) back(caseId, "Case not found");

  try {
    await transitionCase({ caseId, action: "confirm_submitted", actorUserId: user.id });
  } catch (err) {
    if (err instanceof WorkflowError) back(caseId, err.message);
    throw err;
  }
  back(caseId);
}

/** eTAhelp Business: email the traveler a link to check the details and confirm. */
export async function requestTravelerConfirmationAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const user = await requireUser();
  try {
    await requestTravelerConfirmation(user.id, caseId);
  } catch (err) {
    if (err instanceof OrgError) backToOverview(caseId, err.message);
    throw err;
  }
  backToOverview(caseId);
}

/** eTAhelp Business: email the traveler a link to upload their own documents. */
export async function requestTravelerUploadsAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const user = await requireUser();
  try {
    await requestTravelerUploads(user.id, caseId);
  } catch (err) {
    if (err instanceof OrgError) backToOverview(caseId, err.message);
    throw err;
  }
  backToOverview(caseId);
}

/** eTAhelp Business: choose the member who looks after the case. */
export async function setOrgAssigneeAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const assignee = String(formData.get("assignee") ?? "") || null;
  const user = await requireUser();
  try {
    await setOrgCaseAssignee(user.id, caseId, assignee);
  } catch (err) {
    if (err instanceof OrgError) backToOverview(caseId, err.message);
    throw err;
  }
  backToOverview(caseId);
}

export async function travelerMessageAction(formData: FormData) {
  const caseId = String(formData.get("caseId") ?? "");
  const body = String(formData.get("body") ?? "");
  const user = await requireUser();
  const row = await getCaseForUser(caseId, user.id);
  if (!row) back(caseId, "Case not found");
  if (row.status === "completed" || row.status === "cancelled") {
    back(caseId, "This case is closed.");
  }

  try {
    await postCaseMessage({
      caseId,
      authorUserId: user.id,
      authorRole: "traveler",
      body,
    });
  } catch (err) {
    if (err instanceof MessageError) back(caseId, err.message);
    throw err;
  }
  back(caseId);
}
