import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCaseForUser } from "@/features/cases/service";
import { getQuestionById } from "@/features/cases/requirements-lookup";

export async function POST(request: Request) {
  const user = await requireUser();
  const body = await request.json();

  const { caseId, questionId, filename, mimeType, sizeBytes } = body ?? {};
  if (
    typeof caseId !== "string" ||
    typeof questionId !== "string" ||
    typeof filename !== "string" ||
    typeof mimeType !== "string" ||
    typeof sizeBytes !== "number"
  ) {
    return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
  }

  // 1. Ownership: user must own this case
  const row = await getCaseForUser(caseId, user.id);
  if (!row) return NextResponse.json({ error: "Case not found" }, { status: 404 });

  // 2. Question must be a file question in the case's definition
  const question = getQuestionById(row.definition, questionId);
  if (!question || question.type !== "file") {
    return NextResponse.json({ error: "Not a file question" }, { status: 400 });
  }

  // 3. File type + size must match the question's constraints
  if (!question.allowedMimeTypes.includes(mimeType)) {
    return NextResponse.json(
      { error: `Unsupported file type: ${mimeType}` },
      { status: 400 },
    );
  }
  if (sizeBytes <= 0 || sizeBytes > question.maxSizeBytes) {
    return NextResponse.json({ error: "File too large" }, { status: 400 });
  }

  // 4. Build storage key: <caseId>/<questionId>/<uuid>-<safeName>
  const safeName = filename.replace(/[^\w.\- ]+/g, "_").slice(-100);
  const key = `${caseId}/${questionId}/${randomUUID()}-${safeName}`;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUploadUrl(key);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Could not create upload URL" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    uploadUrl: data.signedUrl,
    storageKey: key,
    token: data.token,
  });
}