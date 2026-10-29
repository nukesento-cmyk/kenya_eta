// apps/web/src/app/api/documents/[id]/url/route.ts
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { documents, cases } from "@etahelp/db";
import { and, eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();

  // Ownership check: document must belong to a case the user owns
  const [row] = await db
    .select({ storageKey: documents.storageKey })
    .from(documents)
    .innerJoin(cases, eq(documents.caseId, cases.id))
    .where(
      and(
        eq(documents.id, id),
        eq(cases.ownerUserId, user.id),
      ),
    )
    .limit(1);

  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(row.storageKey, 3600); // 1 hour

  if (error || !data) {
    return NextResponse.json({ error: "Could not sign URL" }, { status: 500 });
  }

  return NextResponse.json({ url: data.signedUrl });
}