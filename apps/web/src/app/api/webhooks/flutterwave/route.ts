import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export async function POST(request: Request) {
  const hash = request.headers.get("verif-hash");
  const secretHash = process.env.FLUTTERWAVE_SECRET_HASH ?? "";

  if (!hash) return NextResponse.json({ error: "No hash" }, { status: 400 });
  const a = Buffer.from(hash);
  const b = Buffer.from(secretHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid hash" }, { status: 401 });
  }

  const raw = await request.text();
  const event = JSON.parse(raw) as { event: string; data: unknown };

  console.log("[flutterwave webhook]", event.event);
  return NextResponse.json({ ok: true });
}