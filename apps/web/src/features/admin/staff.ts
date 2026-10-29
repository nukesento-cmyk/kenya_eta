import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import { auditLogs, profiles, staffMembers } from "@etahelp/db";
import { db } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { STAFF_ROLES, type StaffRole } from "@/lib/permissions";

export class StaffAdminError extends Error {}

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as string[]).includes(value);
}

/** Staff list with whether each person has finished authenticator setup. */
export async function listStaff() {
  const rows = await db
    .select({
      userId: staffMembers.userId,
      role: staffMembers.role,
      since: staffMembers.createdAt,
      email: profiles.email,
      fullName: profiles.fullName,
    })
    .from(staffMembers)
    .innerJoin(profiles, eq(staffMembers.userId, profiles.id))
    .orderBy(asc(profiles.email));

  const admin = createSupabaseAdminClient();
  return Promise.all(
    rows.map(async (r) => {
      const { data } = await admin.auth.admin.mfa.listFactors({ userId: r.userId });
      const mfaReady = !!data?.factors?.some((f) => f.status === "verified");
      return { ...r, mfaReady };
    }),
  );
}

async function adminCountExcluding(userId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(staffMembers)
    .where(and(eq(staffMembers.role, "admin"), ne(staffMembers.userId, userId)));
  return Number(row?.n ?? 0);
}

/**
 * Gives an existing account a staff role, changes it, or removes it
 * (role = null). Admins can't change their own role, and there is always at
 * least one admin left.
 */
export async function setStaffRole(input: {
  actorUserId: string;
  email: string;
  role: StaffRole | null;
}) {
  const email = input.email.trim().toLowerCase();
  const [person] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(sql`lower(${profiles.email}) = ${email}`)
    .limit(1);
  if (!person) {
    throw new StaffAdminError(
      `No account for ${email}. Ask them to sign up first, then add them here.`,
    );
  }
  if (person.id === input.actorUserId) {
    throw new StaffAdminError("You can't change your own role. Ask another admin.");
  }

  const [current] = await db
    .select({ role: staffMembers.role })
    .from(staffMembers)
    .where(eq(staffMembers.userId, person.id))
    .limit(1);
  if (current?.role === "admin" && input.role !== "admin" && (await adminCountExcluding(person.id)) === 0) {
    throw new StaffAdminError("There must always be at least one admin.");
  }
  if ((current?.role ?? null) === input.role) return;

  await db.transaction(async (tx) => {
    if (input.role) {
      await tx
        .insert(staffMembers)
        .values({ userId: person.id, role: input.role })
        .onConflictDoUpdate({ target: staffMembers.userId, set: { role: input.role } });
    } else {
      await tx.delete(staffMembers).where(eq(staffMembers.userId, person.id));
    }
    await tx.insert(auditLogs).values({
      actorUserId: input.actorUserId,
      action: input.role ? "staff.role_changed" : "staff.removed",
      targetType: "profile",
      targetId: person.id,
      metadata: { from: current?.role ?? null, to: input.role },
    });
  });
}

/**
 * Removes someone's authenticator (e.g. lost phone). Their next visit to the
 * staff area asks them to set up a new one.
 */
export async function resetStaffAuthenticator(input: { actorUserId: string; userId: string }) {
  if (input.userId === input.actorUserId) {
    throw new StaffAdminError("You can't reset your own authenticator. Ask another admin.");
  }
  const [member] = await db
    .select({ userId: staffMembers.userId })
    .from(staffMembers)
    .where(eq(staffMembers.userId, input.userId))
    .limit(1);
  if (!member) throw new StaffAdminError("That person isn't staff.");

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId: input.userId });
  if (error) throw new StaffAdminError(`Couldn't read their authenticator: ${error.message}`);
  for (const factor of data?.factors ?? []) {
    const { error: delError } = await admin.auth.admin.mfa.deleteFactor({
      userId: input.userId,
      id: factor.id,
    });
    if (delError) throw new StaffAdminError(`Couldn't reset: ${delError.message}`);
  }
  await db.insert(auditLogs).values({
    actorUserId: input.actorUserId,
    action: "staff.mfa_reset",
    targetType: "profile",
    targetId: input.userId,
  });
}
