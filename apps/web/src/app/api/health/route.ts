import { NextResponse } from "next/server";
import { databaseIsUp } from "@/features/admin/system";

// For uptime monitors (e.g. UptimeRobot, Better Stack): 200 when the app
// and its database answer, 503 otherwise. Reveals nothing else.
export async function GET() {
  const db = await databaseIsUp();
  return NextResponse.json(
    { status: db ? "ok" : "degraded", database: db ? "up" : "down" },
    { status: db ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
