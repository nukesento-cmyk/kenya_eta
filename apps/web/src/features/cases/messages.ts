import { and, asc, eq, ne } from "drizzle-orm";
import { caseMessages, profiles } from "@etahelp/db";
import { db } from "@/lib/db";
import { queueCaseNotification } from "@/features/notifications/case-notifications";

export class MessageError extends Error {}

/**
 * Messages on a case, oldest first. Travelers never see internal notes.
 */
export async function listCaseMessages(
  caseId: string,
  { includeInternal }: { includeInternal: boolean },
) {
  return db
    .select({
      id: caseMessages.id,
      authorRole: caseMessages.authorRole,
      authorEmail: profiles.email,
      kind: caseMessages.kind,
      body: caseMessages.body,
      createdAt: caseMessages.createdAt,
    })
    .from(caseMessages)
    .leftJoin(profiles, eq(caseMessages.authorUserId, profiles.id))
    .where(
      includeInternal
        ? eq(caseMessages.caseId, caseId)
        : and(
            eq(caseMessages.caseId, caseId),
            ne(caseMessages.kind, "internal_note"),
          ),
    )
    .orderBy(asc(caseMessages.createdAt));
}

export async function postCaseMessage(input: {
  caseId: string;
  authorUserId: string;
  authorRole: "traveler" | "staff";
  body: string;
  internal?: boolean;
}) {
  const body = input.body.trim();
  if (!body) throw new MessageError("Message is empty.");
  if (body.length > 5000) throw new MessageError("Message is too long.");
  if (input.internal && input.authorRole !== "staff") {
    throw new MessageError("Only staff can write internal notes.");
  }

  await db.insert(caseMessages).values({
    caseId: input.caseId,
    authorUserId: input.authorUserId,
    authorRole: input.authorRole,
    kind: input.internal ? "internal_note" : "message",
    body,
  });

  if (input.authorRole === "traveler") {
    queueCaseNotification(input.caseId, "traveler_message");
  } else if (!input.internal) {
    queueCaseNotification(input.caseId, "staff_message");
  }
}
