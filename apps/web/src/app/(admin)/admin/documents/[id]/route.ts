import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auditLogs, documents } from "@etahelp/db";
import { db } from "@/lib/db";
import { requireStaffWithRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/features/cases/service";

// Staff open traveler documents through here, so every view is recorded in
// the audit log and the actual file link lives for only a minute.
const LINK_SECONDS = 60;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireStaffWithRole("documents.view");
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [doc] = await db
    .select({ caseId: documents.caseId, storageKey: documents.storageKey, deletedAt: documents.deletedAt })
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);
  if (!doc || doc.deletedAt) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Signed with the staff member's own session: the storage policy (staff
  // reviewers with a verified authenticator) is what grants access.
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from("documents").createSignedUrl(doc.storageKey, LINK_SECONDS);
  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Couldn't open the document" }, { status: 502 });
  }

  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: "document.viewed",
    targetType: "document",
    targetId: id,
    metadata: { caseId: doc.caseId },
  });

  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { "cache-control": "no-store" } });
}
