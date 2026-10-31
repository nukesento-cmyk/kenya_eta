import { and, eq, inArray } from "drizzle-orm";
import {
  auditLogs,
  caseEvents,
  caseMessages,
  cases,
  deletionRequests,
  emailOutbox,
  orders,
  organizationMembers,
  profiles,
} from "@etahelp/db";
import { db } from "@/lib/db";
import { getStaffRole } from "@/lib/permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { purgeCasePersonalData } from "@/features/documents/retention";

export class AccountDeletionError extends Error {}

/** Paid cases our team is still working on. Deleting would abandon them. */
const IN_SERVICE = [
  "in_progress",
  "under_review",
  "awaiting_customer",
  "ready_for_handoff",
  "handed_off",
] as const;
const UNPAID = ["draft", "awaiting_payment"] as const;

/**
 * Erases a traveler's personal data (Data Protection Act s.40) and their
 * sign-in. Kept, without name or email: orders, payments, refunds and case
 * timelines, which tax law and dispute handling require.
 *
 * Each step is idempotent, so if anything fails the traveler (or staff) can
 * simply run it again; progress is recorded in deletion_requests.
 */
export async function deleteAccount(userId: string) {
  // Check we can remove the sign-in *before* touching any data, so a missing
  // server setting can't leave an account half-deleted.
  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (err) {
    console.error("[account] deletion unavailable:", (err as Error).message);
    throw new AccountDeletionError(
      "Account deletion isn't available right now. Nothing was deleted. Please try again later or email us.",
    );
  }

  if (await getStaffRole(userId)) {
    throw new AccountDeletionError(
      "Staff accounts can't be deleted here. Ask an admin to remove your staff role first.",
    );
  }

  // eTAhelp Business: an organisation's cases belong to the organisation, so
  // they must stay with it. Leaving moves them to an owner (features/org).
  const [membership] = await db
    .select({ id: organizationMembers.organizationId })
    .from(organizationMembers)
    .where(eq(organizationMembers.userId, userId))
    .limit(1);
  if (membership) {
    throw new AccountDeletionError(
      "You're in an organisation. Leave it first (Business → Team), so its cases stay with the organisation, then delete your account.",
    );
  }

  const owned = await db
    .select({ id: cases.id, status: cases.status })
    .from(cases)
    .where(eq(cases.ownerUserId, userId));

  if (owned.some((c) => (IN_SERVICE as readonly string[]).includes(c.status))) {
    throw new AccountDeletionError(
      "You have a paid case our team is still working on. Wait until it's completed, or message us from the case page to cancel it first.",
    );
  }

  const [request] = await db
    .insert(deletionRequests)
    .values({ subjectUserId: userId, status: "in_progress" })
    .returning({ id: deletionRequests.id });

  // 1. Unpaid cases and their checkouts are cancelled.
  const unpaid = owned.filter((c) => (UNPAID as readonly string[]).includes(c.status));
  if (unpaid.length > 0) {
    await db.transaction(async (tx) => {
      await tx
        .update(cases)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(inArray(cases.id, unpaid.map((c) => c.id)));
      await tx
        .update(orders)
        .set({ status: "cancelled" })
        .where(and(eq(orders.ownerUserId, userId), eq(orders.status, "pending")));
      await tx.insert(caseEvents).values(
        unpaid.map((c) => ({
          caseId: c.id,
          actorUserId: userId,
          eventType: "cancelled_account_deleted",
          fromStatus: c.status,
          toStatus: "cancelled" as const,
        })),
      );
    });
  }

  // 2. Documents and answers on every case.
  let documentCount = 0;
  for (const c of owned) {
    const { documents } = await purgeCasePersonalData(c.id, "account_deleted", {
      actorUserId: userId,
    });
    documentCount += documents;
  }

  // 3. Messages on their cases can quote personal details either way.
  if (owned.length > 0) {
    await db
      .update(caseMessages)
      .set({ body: "[deleted]" })
      .where(inArray(caseMessages.caseId, owned.map((c) => c.id)));
  }

  // 4. Queued and sent emails hold their address.
  const [current] = await db
    .select({ email: profiles.email })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);
  if (current?.email) {
    await db.delete(emailOutbox).where(eq(emailOutbox.toAddress, current.email));
  }

  // 5. Profile kept only as an anonymous owner for the financial records.
  await db
    .update(profiles)
    .set({ email: `deleted-${userId}@deleted.invalid`, fullName: null })
    .where(eq(profiles.id, userId));

  // 6. Sign-in removed, so the email address can't be used to sign in again.
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error && !/not.?found/i.test(error.message)) {
    await db
      .update(deletionRequests)
      .set({ status: "failed", progress: { step: "auth", error: error.message } })
      .where(eq(deletionRequests.id, request.id));
    throw new AccountDeletionError("Your data was deleted, but we couldn't remove your sign-in. Please try again.");
  }

  const summary = { cases: owned.length, documents: documentCount };
  await db
    .update(deletionRequests)
    .set({ status: "completed", completedAt: new Date(), progress: summary })
    .where(eq(deletionRequests.id, request.id));
  await db.insert(auditLogs).values({
    actorUserId: userId,
    action: "account.deleted",
    targetType: "profile",
    targetId: userId,
    metadata: summary,
  });

  return summary;
}
