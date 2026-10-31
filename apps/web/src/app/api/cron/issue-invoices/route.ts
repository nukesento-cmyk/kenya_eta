import { NextResponse } from "next/server";
import { rejectUnlessCron } from "@/lib/cron";
import { issueDueInvoices } from "@/features/org/billing";

// eTAhelp Business: issues last month's invoices (daily, so a missed run
// catches up; issuing is idempotent). Run it by hand locally with:
//   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/issue-invoices
export async function GET(request: Request) {
  const rejected = rejectUnlessCron(request, "issue-invoices");
  if (rejected) return rejected;
  const result = await issueDueInvoices();
  if (result.issued || result.voided) console.info("[cron/issue-invoices]", JSON.stringify(result));
  return NextResponse.json({ ok: true, ...result });
}
