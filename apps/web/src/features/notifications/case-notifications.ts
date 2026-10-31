import { after } from "next/server";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cases, profiles } from "@etahelp/db";
import { db } from "@/lib/db";
import { enqueueEmail, sendOutboxEmail } from "./outbox";
import { getActiveBrand } from "@/lib/brand-resolver";
import { getEmailSettings } from "@/features/settings/emails";

export type CaseNotice =
  | "payment_confirmed"
  | "added_to_invoice"
  | "request_correction"
  | "approve_for_handoff"
  | "complete"
  | "cancel"
  | "staff_message"
  | "traveler_message"
  | "resubmit"
  | "confirm_submitted"
  | "refund_processed"
  | "case_assigned"
  | "payment_needs_refund"
  | "duplicate_refund_processed";

type Audience = "traveler" | "staff";

/**
 * Emails never contain answers, document details or message text — only that
 * something happened and a link to sign in. Personal data stays in the app.
 */
const TEMPLATES: Record<
  CaseNotice,
  { audience: Audience; subject: string; body: string }
> = {
  added_to_invoice: {
    audience: "traveler",
    subject: "Case added to your invoice",
    body: "This case has been added to your organisation's monthly invoice, and our team will now review it. We'll let you know if anything needs changing.",
  },
  payment_confirmed: {
    audience: "traveler",
    subject: "Payment received",
    body: "We've received your payment. Our team will review your information and let you know if anything needs changing. Your receipt is on your case page.",
  },
  request_correction: {
    audience: "traveler",
    subject: "Action needed on your eTA case",
    body: "Our reviewer has asked for a few changes before your information is ready. Please sign in to see what's needed.",
  },
  approve_for_handoff: {
    audience: "traveler",
    subject: "Ready to submit on the official portal",
    body: "Your information has been checked. Sign in for the steps to submit on the official Kenya eTA portal, where you'll also pay the government fee.",
  },
  complete: {
    audience: "traveler",
    subject: "Your case is complete",
    body: "We've closed your case. The decision on your eTA is made by the Government of Kenya — check its status on the official portal.",
  },
  cancel: {
    audience: "traveler",
    subject: "Your case was cancelled",
    body: "Your case has been cancelled. Sign in to see the reason, or reply through your case page if you have questions.",
  },
  staff_message: {
    audience: "traveler",
    subject: "New message from our team",
    body: "You have a new message about your case. Sign in to read it.",
  },
  refund_processed: {
    audience: "traveler",
    subject: "Your refund has been processed",
    body: "We've refunded your eTAhelp service fee. Depending on your bank or mobile money provider, it can take up to 10 business days to appear.",
  },
  traveler_message: {
    audience: "staff",
    subject: "Traveler sent a message",
    body: "A traveler sent a new message on a case.",
  },
  resubmit: {
    audience: "staff",
    subject: "Corrections submitted — ready for review",
    body: "A traveler has made the requested changes and sent the case back for review.",
  },
  duplicate_refund_processed: {
    audience: "traveler",
    subject: "Your duplicate payment has been refunded",
    body: "You paid twice for the same case, so we've refunded the extra payment. Your case isn't affected. Depending on your bank or mobile money provider, it can take up to 10 business days to appear.",
  },
  payment_needs_refund: {
    audience: "staff",
    subject: "Duplicate payment: refund needed",
    body: "A traveler paid twice for the same case. Open the case and use Refund under Duplicate payments.",
  },
  case_assigned: {
    audience: "staff",
    subject: "A case was assigned to you",
    body: "An admin assigned a case to you. Sign in to review it.",
  },
  confirm_submitted: {
    audience: "staff",
    subject: "Traveler submitted on the official portal",
    body: "A traveler confirmed they submitted on the official portal. The case can be closed.",
  },
};

const assignee = alias(profiles, "assignee");
const owner = alias(profiles, "owner");
const orgAssignee = alias(profiles, "org_assignee");

async function deliver(caseId: string, notice: CaseNotice) {
  const template = TEMPLATES[notice];
  const [row] = await db
    .select({ ownerEmail: owner.email, assigneeEmail: assignee.email, orgAssigneeEmail: orgAssignee.email })
    .from(cases)
    .innerJoin(owner, eq(cases.ownerUserId, owner.id))
    // eTAhelp Business: the member looking after the case gets its emails.
    .leftJoin(orgAssignee, eq(cases.orgAssigneeUserId, orgAssignee.id))
    .leftJoin(assignee, eq(cases.assignedToUserId, assignee.id))
    .where(eq(cases.id, caseId))
    .limit(1);
  if (!row) return;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const brand = getActiveBrand().config.displayName;
  const ref = caseId.slice(0, 8);

  let to: string | null;
  let link: string;
  if (template.audience === "traveler") {
    to = row.orgAssigneeEmail ?? row.ownerEmail;
    link = `${siteUrl}/cases/${caseId}`;
  } else {
    // The assigned reviewer, otherwise the team alerts address (set in .env
    // or on Staff → Email addresses), if there is one.
    to = row.assigneeEmail ?? (await getEmailSettings()).staff_notify_email;
    link = `${siteUrl}/admin/cases/${caseId}`;
  }
  if (!to) return;

  const text = `${template.body}\n\nCase ${ref}: ${link}\n\n— ${brand}`;
  // Recorded first, so a failed send is retried by the cron job, not lost.
  const id = await enqueueEmail(
    {
      to,
      subject: `${template.subject} (case ${ref})`,
      text,
      html: `<p>${template.body}</p><p><a href="${link}">Open case ${ref}</a></p><p>— ${brand}</p>`,
    },
    { kind: notice, caseId },
  );
  await sendOutboxEmail(id);
}

/**
 * Sends the email after the response has gone out, so a slow or failing
 * email provider never blocks or breaks the user's action. Failed sends stay
 * in the outbox and are retried by /api/cron/send-emails.
 */
export function queueCaseNotification(caseId: string, notice: CaseNotice) {
  after(async () => {
    try {
      await deliver(caseId, notice);
    } catch (err) {
      console.error(
        `[notify] ${notice} for case ${caseId} failed:`,
        err instanceof Error ? err.message : err,
      );
    }
  });
}
