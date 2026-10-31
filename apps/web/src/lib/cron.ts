import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

/**
 * The scheduled jobs (Netlify scheduled functions, apps/web/netlify/functions)
 * send "Authorization: Bearer $CRON_SECRET". Returns an error response to
 * send back, or null when the caller is allowed.
 */
export function rejectUnlessCron(request: Request, name: string) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error(`[cron/${name}] CRON_SECRET is not set`);
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
