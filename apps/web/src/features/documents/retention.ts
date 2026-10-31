import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { auditLogs, caseEvents, caseTravelers, cases, documents } from "@etahelp/db";
import { db } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RetentionPolicy {
  /** Days after a case is completed or cancelled. */
  closedDays: number;
  /** Days without activity before an unpaid draft counts as abandoned. */
  abandonedDays: number;
  /** Cases handled per run, to keep each run short. */
  batchSize: number;
}

export function retentionPolicyFromEnv(): RetentionPolicy {
  const num = (v: string | undefined, d: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : d;
  };
  return {
    closedDays: num(process.env.DOCUMENT_RETENTION_DAYS, 30),
    abandonedDays: num(process.env.ABANDONED_CASE_RETENTION_DAYS, 90),
    batchSize: 100,
  };
}

/**
 * Data minimisation: once a case no longer needs them, delete its uploaded
 * documents (storage objects + metadata) and clear its questionnaire answers.
 *
 * Kept: the case shell, timeline, orders, payments and refunds — financial
 * records must be retained for tax and dispute purposes.
 *
 * Safe to run repeatedly; already-purged cases are skipped.
 */
export async function purgeExpiredCaseData(
  policy: RetentionPolicy,
  now = new Date(),
) {
  const closedCutoff = new Date(now.getTime() - policy.closedDays * DAY_MS);
  const abandonedCutoff = new Date(now.getTime() - policy.abandonedDays * DAY_MS);

  const due = await db
    .select({ id: cases.id, status: cases.status })
    .from(cases)
    .where(
      and(
        isNull(cases.deletedAt),
        or(
          and(
            inArray(cases.status, ["completed", "cancelled"]),
            lt(cases.updatedAt, closedCutoff),
          ),
          and(
            inArray(cases.status, ["draft", "awaiting_payment"]),
            lt(cases.updatedAt, abandonedCutoff),
          ),
        ),
        // Still holds personal data.
        or(
          sql`${cases.answers} <> '{}'::jsonb`,
          sql`exists (select 1 from ${documents} d where d.case_id = ${cases.id} and d.deleted_at is null)`,
        ),
      ),
    )
    .limit(policy.batchSize);

  const result = { cases: 0, documents: 0, failed: [] as string[] };

  for (const c of due) {
    const reason =
      c.status === "completed" || c.status === "cancelled" ? "case_closed" : "abandoned";
    try {
      const { documents: n } = await purgeCasePersonalData(c.id, reason, {
        now,
        auditMetadata: { policy },
      });
      result.cases += 1;
      result.documents += n;
    } catch (err) {
      console.error(
        `[retention] purge failed for case ${c.id}:`,
        err instanceof Error ? err.message : err,
      );
      result.failed.push(c.id);
    }
  }

  return result;
}

export class PurgeError extends Error {}

/**
 * Deletes one case's personal data: its uploaded files (storage + metadata)
 * and its questionnaire answers. Keeps the case shell, timeline, orders and
 * payments. Used by the retention job and by account deletion.
 *
 * Files are deleted first; if that fails nothing is marked deleted and a
 * PurgeError is thrown, so a retry finds everything still tracked.
 */
export async function purgeCasePersonalData(
  caseId: string,
  reason: "case_closed" | "abandoned" | "account_deleted",
  opts: { now?: Date; actorUserId?: string; auditMetadata?: Record<string, unknown> } = {},
) {
  const now = opts.now ?? new Date();
  const docs = await db
    .select({ id: documents.id, storageKey: documents.storageKey })
    .from(documents)
    .where(and(eq(documents.caseId, caseId), isNull(documents.deletedAt)));

  if (docs.length > 0) {
    const { error } = await createSupabaseAdminClient()
      .storage.from("documents")
      .remove(docs.map((d) => d.storageKey));
    if (error) throw new PurgeError(`storage delete failed: ${error.message}`);
  }

  await db.transaction(async (tx) => {
    if (docs.length > 0) {
      await tx
        .update(documents)
        .set({ status: "deleted", deletedAt: now, originalName: "[deleted]" })
        .where(inArray(documents.id, docs.map((d) => d.id)));
    }
    // updatedAt is left alone: this isn't activity on the case.
    await tx.update(cases).set({ answers: {} }).where(eq(cases.id, caseId));
    // eTAhelp Business: the traveler's name and email go too (the organisation
    // keeps the case, its timeline and payment, not the person's details).
    await tx
      .update(caseTravelers)
      .set({ fullName: "[deleted]", email: "[deleted]", consentTokenHash: null, uploadTokenHash: null, consentDeclineReason: null })
      .where(eq(caseTravelers.caseId, caseId));
    await tx.insert(caseEvents).values({
      caseId,
      actorUserId: opts.actorUserId,
      eventType: "personal_data_purged",
      metadata: { reason, documents: docs.length },
    });
    await tx.insert(auditLogs).values({
      actorUserId: opts.actorUserId,
      action: "retention.purge",
      targetType: "case",
      targetId: caseId,
      metadata: { reason, documents: docs.length, ...opts.auditMetadata },
    });
  });

  return { documents: docs.length };
}
