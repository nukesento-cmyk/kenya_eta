import { NextResponse } from "next/server";
import { rejectUnlessCron } from "@/lib/cron";
import { processDueEmails } from "@/features/notifications/outbox";

// Retries emails that failed to send. Called every 10 minutes by a Netlify
// scheduled function (netlify/functions/cron-send-emails.mts).
// Run it by hand locally with:
//   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/send-emails
export async function GET(request: Request) {
  const rejected = rejectUnlessCron(request, "send-emails");
  if (rejected) return rejected;

  const result = await processDueEmails();
  if (result.sent || result.retrying || result.failed) {
    console.info("[cron/send-emails]", JSON.stringify(result));
  }
  return NextResponse.json({ ok: true, ...result });
}
