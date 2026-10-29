import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents } from "@etahelp/db";
import {
  TRAVELER_EDITABLE_STATUSES,
  getCaseForUser,
} from "@/features/cases/service";
import { sniffFileType } from "@/lib/file-signature";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getQuestionById } from "@/features/cases/requirements-lookup";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const user = await requireUser();
  const body = await request.json();

  const { caseId, questionId, storageKey, originalName, mimeType, sizeBytes } =
    body ?? {};

  if (
    typeof caseId !== "string" ||
    typeof questionId !== "string" ||
    typeof storageKey !== "string" ||
    typeof originalName !== "string" ||
    typeof mimeType !== "string" ||
    typeof sizeBytes !== "number"
  ) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  // Ownership + question check
  const row = await getCaseForUser(caseId, user.id);
  if (!row) return NextResponse.json({ error: "Case not found" }, { status: 404 });

  const question = getQuestionById(row.definition, questionId);
  if (!question || question.type !== "file") {
    return NextResponse.json({ error: "Not a file question" }, { status: 400 });
  }

  // Storage key must be inside this case + question folder
  const expectedPrefix = `${caseId}/${questionId}/`;
  if (!storageKey.startsWith(expectedPrefix)) {
    return NextResponse.json({ error: "Invalid storage key" }, { status: 400 });
  }

  // Files can only be added while the traveler may still edit the case.
  if (!(TRAVELER_EDITABLE_STATUSES as readonly string[]).includes(row.status)) {
    return NextResponse.json({ error: "This case can no longer be edited" }, { status: 409 });
  }

  // Fetch what was actually uploaded and check it ourselves: the browser's
  // claimed type and size can't be trusted.
  const supabase = await createSupabaseServerClient();
  const { data: blob, error: downloadErr } = await supabase.storage
    .from("documents")
    .download(storageKey);
  if (downloadErr || !blob) {
    return NextResponse.json(
      { error: "Uploaded file not found in storage" },
      { status: 400 },
    );
  }

  const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const detected = sniffFileType(head);
  const allowed = question.allowedMimeTypes as readonly string[];
  const problem =
    !detected
      ? "This file isn't a valid PDF, PNG or JPEG."
      : !allowed.includes(detected)
        ? `This question doesn't accept ${detected} files.`
        : blob.size > question.maxSizeBytes
          ? "File too large."
          : null;

  if (problem) {
    // Don't keep rejected files around. Best effort: needs the service key.
    try {
      await createSupabaseAdminClient().storage.from("documents").remove([storageKey]);
    } catch (err) {
      console.error("[documents/register] could not remove rejected upload:", err instanceof Error ? err.message : err);
    }
    return NextResponse.json({ error: problem }, { status: 400 });
  }

  const [inserted] = await db
    .insert(documents)
    .values({
      caseId,
      storageKey,
      originalName: originalName.slice(0, 200),
      mimeType: detected!, // what the bytes say, not what the browser said
      sizeBytes: blob.size,
      uploadedByUserId: user.id,
      status: "uploaded",
    })
    .returning({ id: documents.id });

  return NextResponse.json({ documentId: inserted.id });
}
