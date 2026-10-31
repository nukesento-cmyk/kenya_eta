import { NextResponse } from "next/server";
import { travelerUploadUrl, UploadError } from "@/features/org/traveler-uploads";

/** A traveler's upload link (no account): a signed URL for one file. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const { token, questionId, filename, mimeType, sizeBytes } = body ?? {};
  if (typeof token !== "string" || typeof questionId !== "string" || typeof filename !== "string" || typeof mimeType !== "string" || typeof sizeBytes !== "number") {
    return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 });
  }
  try {
    return NextResponse.json(await travelerUploadUrl(token, { questionId, filename, mimeType, sizeBytes }));
  } catch (err) {
    if (err instanceof UploadError) return NextResponse.json({ error: err.message }, { status: 400 });
    throw err;
  }
}
