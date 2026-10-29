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
function back(caseId: string, error?: string): never {
  revalidatePath(`/cases/${caseId}`);
  redirect(`/cases/${caseId}${error ? `?error=${encodeURIComponent(error)}` : ""}`);
}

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
