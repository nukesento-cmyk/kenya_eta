import { NextResponse } from "next/server";
import { rejectUnlessCron } from "@/lib/cron";
import {
  purgeExpiredCaseData,
  retentionPolicyFromEnv,
} from "@/features/documents/retention";
import { purgeOldEmails } from "@/features/notifications/outbox";

// Called daily by a Netlify scheduled function (netlify/functions/cron-purge-documents.mts).
// Run it by hand locally with:
//   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/purge-documents
export async function GET(request: Request) {
  const rejected = rejectUnlessCron(request, "purge-documents");
  if (rejected) return rejected;

  const policy = retentionPolicyFromEnv();
  const result = await purgeExpiredCaseData(policy);
  const emailsDeleted = await purgeOldEmails();
  console.info("[cron/purge-documents]", JSON.stringify({ policy, ...result, emailsDeleted }));
  return NextResponse.json({ ok: true, policy, ...result, emailsDeleted });
}
