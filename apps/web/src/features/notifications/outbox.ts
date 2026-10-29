import { and, eq, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { emailOutbox } from "@etahelp/db";
import { db } from "@/lib/db";
import { sendEmail, type EmailMessage } from "@/lib/email";
import { nextRetryDelayMs, SEND_LEASE_MS } from "@/lib/retry-schedule";

type OutboxRow = typeof emailOutbox.$inferSelect;

/** Records an email to send. Returns its id; call sendOutboxEmail to try now. */
export async function enqueueEmail(
  message: EmailMessage,
  meta: { kind: string; caseId?: string | null },
) {
  const [row] = await db
    .insert(emailOutbox)
    .values({
      kind: meta.kind,
      caseId: meta.caseId ?? null,
      toAddress: message.to,
      subject: message.subject,
      textBody: message.text,
      htmlBody: message.html ?? null,
    })
    .returning({ id: emailOutbox.id });
  return row.id;
}

/**
 * Claims due emails atomically: a claimed row gets a lease (next_attempt_at
 * pushed forward), so an immediate send and the cron job never send the same
 * email twice. A sender that crashes mid-send loses its lease and the row is
 * retried later.
 */
async function claim(where: SQL, limit: number): Promise<OutboxRow[]> {
  const leaseUntil = new Date(Date.now() + SEND_LEASE_MS);
  const rows = await db.execute(sql`
    update email_outbox set status = 'sending', next_attempt_at = ${leaseUntil.toISOString()}::timestamptz
    where id in (
      select id from email_outbox
      where status in ('pending', 'sending') and next_attempt_at <= now() and ${where}
      order by next_attempt_at
      limit ${limit}
      for update skip locked
    )
    returning id`);
  const ids = (rows as unknown as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) return [];
  return db.select().from(emailOutbox).where(inArray(emailOutbox.id, ids));
}

async function attempt(row: OutboxRow) {
  try {
    await sendEmail({
      to: row.toAddress,
      subject: row.subject,
      text: row.textBody,
      html: row.htmlBody ?? undefined,
    });
    await db
      .update(emailOutbox)
      .set({ status: "sent", sentAt: new Date(), attempts: row.attempts + 1, lastError: null })
      .where(eq(emailOutbox.id, row.id));
    return "sent" as const;
  } catch (err) {
    const attempts = row.attempts + 1;
    const delay = nextRetryDelayMs(attempts);
    const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
    await db
      .update(emailOutbox)
      .set({
        status: delay === null ? "failed" : "pending",
        attempts,
        lastError: message,
        nextAttemptAt: new Date(Date.now() + (delay ?? 0)),
      })
      .where(eq(emailOutbox.id, row.id));
    // No address or content in logs: the id is enough to look it up.
    console.error(
      `[email] ${row.kind} ${row.id} attempt ${attempts} failed${delay === null ? " — giving up" : ""}: ${message}`,
    );
    return delay === null ? ("failed" as const) : ("retrying" as const);
  }
}

/** Tries one queued email right away (used straight after enqueueing). */
export async function sendOutboxEmail(id: string) {
  const [row] = await claim(sql`id = ${id}`, 1);
  return row ? attempt(row) : "not_due";
}

/** Sends everything that is due. Called by the cron job. */
export async function processDueEmails(limit = 50) {
  const rows = await claim(sql`true`, limit);
  const result = { sent: 0, retrying: 0, failed: 0 };
  for (const row of rows) result[await attempt(row)] += 1;
  return result;
}

/** Old outbox rows hold an email address, so they don't stay forever. */
export async function purgeOldEmails(now = new Date()) {
  const day = 24 * 3_600_000;
  const deleted = await db
    .delete(emailOutbox)
    .where(
      or(
        and(eq(emailOutbox.status, "sent"), lt(emailOutbox.createdAt, new Date(now.getTime() - 30 * day))),
        and(eq(emailOutbox.status, "failed"), lt(emailOutbox.createdAt, new Date(now.getTime() - 90 * day))),
      ),
    )
    .returning({ id: emailOutbox.id });
  return deleted.length;
}
