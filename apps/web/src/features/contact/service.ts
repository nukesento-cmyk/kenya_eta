import { and, eq, gt, sql } from "drizzle-orm";
import { emailOutbox } from "@etahelp/db";
import { db } from "@/lib/db";
import { getEmailSettings } from "@/features/settings/emails";
import { enqueueEmail } from "@/features/notifications/outbox";
import { CONTACT_TOPICS, type ContactInput, type ContactTopic } from "./topics";

export { CONTACT_TOPICS, validateContact, type ContactErrors, type ContactInput, type ContactTopic } from "./topics";

const PER_SENDER_PER_HOUR = 3;
const ALL_SENDERS_PER_HOUR = 60;

/** The sender's address ends the subject, so we can count their messages. */
function subjectFor(input: ContactInput) {
  return `[Contact] ${CONTACT_TOPICS[input.topic as ContactTopic]} — ${input.email}`;
}

/**
 * Queues the message for our support inbox. It only ever goes to our own
 * address (never the sender's), so the form can't be used to send email to
 * other people. Returns { limited: true } when the sender, or everyone
 * together, is over the hourly limit.
 */
export async function submitContact(input: ContactInput): Promise<{ id: string } | { limited: true }> {
  const hourAgo = new Date(Date.now() - 3_600_000);
  const suffix = `— ${input.email}`;
  const [counts] = await db
    .select({
      all: sql<number>`count(*)::int`,
      mine: sql<number>`count(*) filter (where right(${emailOutbox.subject}, ${suffix.length}::int) = ${suffix})::int`,
    })
    .from(emailOutbox)
    .where(and(eq(emailOutbox.kind, "contact_form"), gt(emailOutbox.createdAt, hourAgo)));
  if ((counts?.mine ?? 0) >= PER_SENDER_PER_HOUR || (counts?.all ?? 0) >= ALL_SENDERS_PER_HOUR) {
    return { limited: true };
  }

  const text = [
    `From: ${input.name} <${input.email}>`,
    `About: ${CONTACT_TOPICS[input.topic as ContactTopic]}`,
    input.caseReference ? `Case reference: ${input.caseReference}` : null,
    "",
    input.message,
    "",
    "—",
    "Sent from the contact form. Reply to the sender's address above, not to this email.",
  ]
    .filter((l) => l !== null)
    .join("\n");

  const id = await enqueueEmail(
    { to: (await getEmailSettings()).contact_inbox, subject: subjectFor(input), text },
    { kind: "contact_form" },
  );
  return { id };
}
