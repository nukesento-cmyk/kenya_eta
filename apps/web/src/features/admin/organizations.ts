import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { auditLogs, cases, organizationMembers, organizations, orders, profiles } from "@etahelp/db";
import { db } from "@/lib/db";
import { isUuid } from "@/features/cases/service";

export class OrgAdminError extends Error {}

/** Every organisation, newest first, with its size and activity. Staff only. */
export async function listOrganizationsForStaff(q = "") {
  const search = q.trim().slice(0, 100);
  return db
    .select({
      id: organizations.id,
      name: organizations.name,
      kind: organizations.kind,
      createdAt: organizations.createdAt,
      suspendedAt: organizations.suspendedAt,
      members: sql<number>`(select count(*)::int from ${organizationMembers} where ${organizationMembers.organizationId} = ${organizations.id})`,
      cases: sql<number>`(select count(*)::int from ${cases} where ${cases.organizationId} = ${organizations.id} and ${cases.deletedAt} is null)`,
      paid: sql<number>`(select count(*)::int from ${orders} where ${orders.organizationId} = ${organizations.id} and ${orders.status} = 'paid')`,
      createdBy: profiles.email,
    })
    .from(organizations)
    .leftJoin(profiles, eq(organizations.createdByUserId, profiles.id))
    .where(search ? or(ilike(organizations.name, `%${search}%`), ilike(profiles.email, `%${search}%`)) : undefined)
    .orderBy(desc(organizations.createdAt))
    .limit(500);
}

export async function getOrganizationForStaff(id: string) {
  if (!isUuid(id)) return null;
  const [org] = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      kind: organizations.kind,
      slug: organizations.slug,
      createdAt: organizations.createdAt,
      suspendedAt: organizations.suspendedAt,
      createdBy: profiles.email,
    })
    .from(organizations)
    .leftJoin(profiles, eq(organizations.createdByUserId, profiles.id))
    .where(eq(organizations.id, id))
    .limit(1);
  return org ?? null;
}

/**
 * Pauses (or restores) an organisation. Paused: members can still see their
 * cases, but can't start, import or pay for cases, ask travelers to confirm,
 * or invite anyone. Cases already paid carry on as normal.
 */
export async function setOrganizationSuspended(actorUserId: string, id: string, suspend: boolean, reason: string) {
  const org = await getOrganizationForStaff(id);
  if (!org) throw new OrgAdminError("Organisation not found.");
  const note = reason.trim().slice(0, 1000);
  if (suspend && note.length < 3) throw new OrgAdminError("Give a reason; it goes in the audit log.");
  if (!!org.suspendedAt === suspend) return;
  await db.transaction(async (tx) => {
    await tx
      .update(organizations)
      .set({ suspendedAt: suspend ? new Date() : null })
      .where(and(eq(organizations.id, id), suspend ? isNull(organizations.suspendedAt) : sql`${organizations.suspendedAt} is not null`));
    await tx.insert(auditLogs).values({
      actorUserId,
      action: suspend ? "org.suspended" : "org.restored",
      targetType: "organization",
      targetId: id,
      metadata: { name: org.name, reason: note || null },
    });
  });
}
