import { auditLogs } from "@etahelp/db";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { buildAccountExport } from "@/features/account/export";

// "Download my data": a JSON file of everything we hold about the signed-in
// traveler. Only ever their own data — the user id comes from the session.
export async function GET() {
  const user = await requireUser();
  const data = await buildAccountExport(user.id);

  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: "account.exported",
    targetType: "profile",
    targetId: user.id,
  });

  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="etahelp-my-data-${date}.json"`,
      // Contains personal data: never cache it anywhere.
      "cache-control": "no-store",
    },
  });
}
