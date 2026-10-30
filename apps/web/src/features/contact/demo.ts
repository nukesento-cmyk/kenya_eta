import { and, eq, gt, sql } from "drizzle-orm";
import { emailOutbox } from "@etahelp/db";
import { db } from "@/lib/db";
import { isEmail } from "@/lib/email-settings";
import { enqueueEmail } from "@/features/notifications/outbox";
import { getEmailSettings } from "@/features/settings/emails";

import { ORGANISATION_TYPES, VOLUMES } from "./demo-options";

export { ORGANISATION_TYPES, VOLUMES };

export type DemoInput = {
  name: string;
  email: string;
  organisation: string;
  type: string;
  volume: string;
  message: string;
};
export type DemoErrors = Partial<Record<keyof DemoInput, string>>;

export function validateDemo(input: DemoInput): DemoErrors {
  const errors: DemoErrors = {};
  if (!input.name || input.name.length > 100) errors.name = "Enter your name.";
  if (!isEmail(input.email)) errors.email = "Enter your work email.";
  if (!input.organisation || input.organisation.length > 150) errors.organisation = "Enter your organisation's name.";
  if (!Object.hasOwn(ORGANISATION_TYPES, input.type)) errors.type = "Choose what kind of organisation you are.";
  if (!(VOLUMES as readonly string[]).includes(input.volume)) errors.volume = "Choose roughly how many travelers a month.";
  if (input.message.length > 2000) errors.message = "Please keep it under 2,000 characters.";
  return errors;
}

/** Queues the request for the contact inbox. Same hourly limits as the contact form. */
export async function submitDemoRequest(input: DemoInput): Promise<{ id: string } | { limited: true }> {
  const hourAgo = new Date(Date.now() - 3_600_000);
  const suffix = `— ${input.email}`;
  const [counts] = await db
    .select({
      all: sql<number>`count(*)::int`,
      mine: sql<number>`count(*) filter (where right(${emailOutbox.subject}, ${suffix.length}::int) = ${suffix})::int`,
    })
    .from(emailOutbox)
    .where(and(eq(emailOutbox.kind, "business_demo"), gt(emailOutbox.createdAt, hourAgo)));
  if ((counts?.mine ?? 0) >= 3 || (counts?.all ?? 0) >= 30) return { limited: true };

  const text = [
    `From: ${input.name} <${input.email}>`,
    `Organisation: ${input.organisation}`,
    `Type: ${ORGANISATION_TYPES[input.type as keyof typeof ORGANISATION_TYPES]}`,
    `Travelers a month: ${input.volume}`,
    "",
    input.message || "(no message)",
    "",
    "—",
    "Business demo request from the website. Reply to the sender's address above.",
  ].join("\n");

  const id = await enqueueEmail(
    { to: (await getEmailSettings()).contact_inbox, subject: `[Business demo] ${input.organisation} ${suffix}`, text },
    { kind: "business_demo" },
  );
  return { id };
}
