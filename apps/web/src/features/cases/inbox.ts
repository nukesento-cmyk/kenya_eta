import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { caseMessages, cases, serviceCatalog } from "@etahelp/db";
import { db } from "@/lib/db";

/** Each of the traveler's cases with its latest visible message. */
export async function listInboxForUser(ownerUserId: string) {
  const owned = await db
    .select({ id: cases.id, status: cases.status, serviceName: serviceCatalog.name })
    .from(cases)
    .leftJoin(serviceCatalog, eq(cases.serviceCatalogId, serviceCatalog.id))
    .where(and(eq(cases.ownerUserId, ownerUserId), isNull(cases.deletedAt)));
  if (owned.length === 0) return [];

  const messages = await db
    .select({
      caseId: caseMessages.caseId,
      authorRole: caseMessages.authorRole,
      kind: caseMessages.kind,
      body: caseMessages.body,
      createdAt: caseMessages.createdAt,
    })
    .from(caseMessages)
    .where(
      and(
        inArray(caseMessages.caseId, owned.map((c) => c.id)),
        ne(caseMessages.kind, "internal_note"),
      ),
    )
    .orderBy(desc(caseMessages.createdAt));

  return owned
    .map((c) => ({ ...c, latest: messages.find((m) => m.caseId === c.id) ?? null }))
    .sort((a, b) => (b.latest?.createdAt.getTime() ?? 0) - (a.latest?.createdAt.getTime() ?? 0));
}
