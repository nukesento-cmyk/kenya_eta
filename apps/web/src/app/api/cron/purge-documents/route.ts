import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import {
  purgeExpiredCaseData,
  retentionPolicyFromEnv,
} from "@/features/documents/retention";

// Called daily by Vercel Cron (see vercel.json), which sends
// "Authorization: Bearer $CRON_SECRET". Run it by hand locally with:
//   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/purge-documents
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/purge-documents] CRON_SECRET is not set");
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const policy = retentionPolicyFromEnv();
  const result = await purgeExpiredCaseData(policy);
  console.info("[cron/purge-documents]", JSON.stringify({ policy, ...result }));
  return NextResponse.json({ ok: true, policy, ...result });
}
