import { NextResponse } from "next/server";
import { registerTravelerUpload, UploadError } from "@/features/org/traveler-uploads";

/** A traveler's upload link (no account): check the uploaded file and attach it to the case. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const { token, questionId, storageKey, originalName } = body ?? {};
  if (typeof token !== "string" || typeof questionId !== "string" || typeof storageKey !== "string" || typeof originalName !== "string") {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  try {
    return NextResponse.json(await registerTravelerUpload(token, { questionId, storageKey, originalName }));
  } catch (err) {
    if (err instanceof UploadError) return NextResponse.json({ error: err.message }, { status: 400 });
    throw err;
  }
}
