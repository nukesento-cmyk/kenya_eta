/**
 * eTAhelp Business: the traveler uploads their own documents (passport photo
 * page, photo, bookings…) from an emailed link, while the organisation fills
 * in the rest. No account needed: the link is the proof. Files get the same
 * checks as any upload (real file type and size, read from storage).
 */
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { caseEvents, caseTravelers, cases, documents, organizations, profiles, requirementVersions } from "@etahelp/db";
import { evaluateCondition, type RequirementDefinition, type RequirementQuestion } from "@etahelp/validation";
import { db } from "@/lib/db";
import { getActiveBrand } from "@/lib/brand-resolver";
import { absoluteUrl } from "@/lib/site-url";
import { sniffFileType } from "@/lib/file-signature";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { CONSENT_LINK_DAYS, hashToken, looksLikeToken, newToken } from "@/lib/org/consent";
import { getCaseForUser } from "@/features/cases/service";
import { enqueueEmail, sendOutboxEmail } from "@/features/notifications/outbox";
import { getCaseTraveler } from "./cases";
import { assertActive, getMembership, OrgError } from "./organizations";

const DAY_MS = 24 * 60 * 60 * 1000;
const RESEND_AFTER_MS = 2 * 60 * 1000;

export type FileQuestion = Extract<RequirementQuestion, { type: "file" }>;

/** The document questions that apply to this case right now (some depend on, e.g., the purpose of travel). */
export function visibleFileQuestions(definition: RequirementDefinition, answers: Record<string, unknown>): FileQuestion[] {
  return definition.questions.filter(
    (q): q is FileQuestion => q.type === "file" && (!q.visibleWhen || evaluateCondition(q.visibleWhen, answers)),
  );
}

/** A member emails the traveler a link to upload their own documents. */
export async function requestTravelerUploads(userId: string, caseId: string) {
  const row = await getCaseForUser(caseId, userId);
  if (!row || !row.organizationId) throw new OrgError("Case not found.");
  const m = await getMembership(userId);
  if (!m || m.organizationId !== row.organizationId) throw new OrgError("Case not found.");
  assertActive(m);
  if (row.status !== "draft" && row.status !== "awaiting_customer") {
    throw new OrgError("Documents can only be added while the case is being prepared or corrected.");
  }
  const traveler = await getCaseTraveler(caseId);
  if (!traveler) throw new OrgError("This case has no traveler.");
  if (traveler.uploadRequestedAt && Date.now() - traveler.uploadRequestedAt.getTime() < RESEND_AFTER_MS) {
    throw new OrgError("We've just sent the link. Wait a couple of minutes before sending it again.");
  }

  const { token, hash } = newToken();
  await db.transaction(async (tx) => {
    await tx
      .update(caseTravelers)
      .set({
        uploadTokenHash: hash,
        uploadTokenExpiresAt: new Date(Date.now() + CONSENT_LINK_DAYS * DAY_MS),
        uploadRequestedAt: new Date(),
        uploadRequestedByUserId: userId,
      })
      .where(eq(caseTravelers.caseId, caseId));
    await tx.insert(caseEvents).values({
      caseId,
      actorUserId: userId,
      eventType: "traveler_upload_requested",
      metadata: { travelerEmail: traveler.email },
    });
  });

  const brand = getActiveBrand().config.displayName;
  const link = absoluteUrl(`/upload/${token}`);
  const id = await enqueueEmail(
    {
      to: traveler.email,
      subject: `${m.name} asks you to upload documents for your Kenya eTA`,
      text: [
        `Hello ${traveler.fullName},`,
        "",
        `${m.name} is preparing a Kenya eTA application for you with ${brand}, a private assistance service (not the Government of Kenya).`,
        "",
        `Please upload your documents (such as your passport photo page and a photo) here: ${link}`,
        "",
        `The link works for ${CONSENT_LINK_DAYS} days. Please don't forward it. You'll get a separate email to check and confirm your details before anything is paid for.`,
        `If you don't know ${m.name}, don't upload anything; reply to tell us.`,
        "",
        `— ${brand}`,
      ].join("\n"),
    },
    { kind: "traveler_upload", caseId },
  );
  after(async () => {
    try {
      await sendOutboxEmail(id);
    } catch (err) {
      console.error("[org] traveler_upload email failed:", err instanceof Error ? err.message : err);
    }
  });
}

/** The upload page's view of a case, from the link's token. Null if the link isn't valid. */
export async function getUploadByToken(token: string) {
  if (!looksLikeToken(token)) return null;
  const [row] = await db
    .select({
      caseId: cases.id,
      status: cases.status,
      answers: cases.answers,
      ownerUserId: cases.ownerUserId,
      definition: requirementVersions.definition,
      fullName: caseTravelers.fullName,
      expiresAt: caseTravelers.uploadTokenExpiresAt,
      requestedByUserId: caseTravelers.uploadRequestedByUserId,
      organizationName: organizations.name,
      suspendedAt: organizations.suspendedAt,
      requestedBy: profiles.fullName,
    })
    .from(caseTravelers)
    .innerJoin(cases, eq(caseTravelers.caseId, cases.id))
    .innerJoin(requirementVersions, eq(cases.requirementVersionId, requirementVersions.id))
    .innerJoin(organizations, eq(caseTravelers.organizationId, organizations.id))
    .leftJoin(profiles, eq(caseTravelers.uploadRequestedByUserId, profiles.id))
    .where(and(eq(caseTravelers.uploadTokenHash, hashToken(token)), isNull(cases.deletedAt)))
    .limit(1);
  if (!row) return null;
  const expired = !row.expiresAt || row.expiresAt.getTime() < Date.now();
  const open = !expired && !row.suspendedAt && (row.status === "draft" || row.status === "awaiting_customer");
  return { ...row, expired, open };
}

export class UploadError extends Error {}

async function openUpload(token: string, questionId: string) {
  const view = await getUploadByToken(token);
  if (!view) throw new UploadError("This link isn't valid.");
  if (!view.open) throw new UploadError(view.expired ? "This link has expired. Ask for a new one." : "This application can't take new documents now.");
  const question = visibleFileQuestions(view.definition, view.answers).find((q) => q.id === questionId);
  if (!question) throw new UploadError("That document isn't needed for this application.");
  return { view, question };
}

/** Step 1: a signed URL to upload one file straight to private storage. */
export async function travelerUploadUrl(token: string, input: { questionId: string; filename: string; mimeType: string; sizeBytes: number }) {
  const { view, question } = await openUpload(token, input.questionId);
  if (!question.allowedMimeTypes.includes(input.mimeType)) throw new UploadError(`Unsupported file type: ${input.mimeType}`);
  if (input.sizeBytes <= 0 || input.sizeBytes > question.maxSizeBytes) throw new UploadError("File too large.");
  const safeName = input.filename.replace(/[^\w.\- ]+/g, "_").slice(-100);
  const storageKey = `${view.caseId}/${question.id}/${randomUUID()}-${safeName}`;
  // No signed-in user here, so the server signs the upload (the link was the check).
  const { data, error } = await createSupabaseAdminClient().storage.from("documents").createSignedUploadUrl(storageKey);
  if (error || !data) throw new Error(error?.message ?? "Could not create upload URL");
  return { uploadUrl: data.signedUrl, storageKey };
}

/**
 * Step 2: check what actually arrived, record it, and attach it to the
 * question's answer (replacing the old file when only one is allowed).
 */
export async function registerTravelerUpload(token: string, input: { questionId: string; storageKey: string; originalName: string }) {
  const { view, question } = await openUpload(token, input.questionId);
  if (!input.storageKey.startsWith(`${view.caseId}/${question.id}/`)) throw new UploadError("Invalid storage key");

  const admin = createSupabaseAdminClient();
  const { data: blob, error } = await admin.storage.from("documents").download(input.storageKey);
  if (error || !blob) throw new UploadError("Uploaded file not found in storage");
  const detected = sniffFileType(new Uint8Array(await blob.slice(0, 16).arrayBuffer()));
  const problem = !detected
    ? "This file isn't a valid PDF, PNG or JPEG."
    : !(question.allowedMimeTypes as readonly string[]).includes(detected)
      ? `This document doesn't accept ${detected} files.`
      : blob.size > question.maxSizeBytes
        ? "File too large."
        : null;
  if (problem) {
    await admin.storage.from("documents").remove([input.storageKey]).catch(() => undefined);
    throw new UploadError(problem);
  }

  return db.transaction(async (tx) => {
    const [doc] = await tx
      .insert(documents)
      .values({
        caseId: view.caseId,
        storageKey: input.storageKey,
        originalName: input.originalName.slice(0, 200),
        mimeType: detected!,
        sizeBytes: blob.size,
        // The traveler has no account; the member who sent the link is on record.
        uploadedByUserId: view.requestedByUserId ?? view.ownerUserId,
        status: "uploaded",
      })
      .returning({ id: documents.id });
    // Re-read the answers inside the transaction, so two uploads at once don't overwrite each other.
    const [current] = await tx.select({ answers: cases.answers }).from(cases).where(eq(cases.id, view.caseId)).for("update");
    const existing = Array.isArray(current?.answers[question.id]) ? (current!.answers[question.id] as string[]) : [];
    const next = question.maxFiles === 1 ? [doc.id] : [...existing, doc.id].slice(-question.maxFiles);
    await tx
      .update(cases)
      .set({ answers: { ...current!.answers, [question.id]: next }, updatedAt: new Date() })
      .where(eq(cases.id, view.caseId));
    await tx.insert(caseEvents).values({
      caseId: view.caseId,
      actorUserId: null,
      eventType: "traveler_uploaded_document",
      metadata: { questionId: question.id },
    });
    return { documentId: doc.id };
  });
}

/** Names of the files already attached to each document question, for the upload page. */
export async function attachedFiles(caseId: string, answers: Record<string, unknown>, questions: FileQuestion[]) {
  const rows = await db
    .select({ id: documents.id, name: documents.originalName })
    .from(documents)
    .where(and(eq(documents.caseId, caseId), isNull(documents.deletedAt)));
  const names = new Map(rows.map((r) => [r.id, r.name]));
  return Object.fromEntries(
    questions.map((q) => [
      q.id,
      (Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : []).filter((id) => names.has(id)).map((id) => ({ id, name: names.get(id)! })),
    ]),
  ) as Record<string, { id: string; name: string }[]>;
}
