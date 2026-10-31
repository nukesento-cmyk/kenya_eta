import { and, desc, eq, like, lt, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditLogs, profiles } from "@etahelp/db";
import { db } from "@/lib/db";
import { CASE_ACTIONS } from "@/features/cases/workflow";

export const AUDIT_CATEGORIES = {
  all: { label: "All", prefixes: [] as string[] },
  cases: { label: "Cases", prefixes: ["case."] },
  documents: { label: "Documents", prefixes: ["document."] },
  payments: { label: "Payments", prefixes: ["payment."] },
  staff: { label: "Staff", prefixes: ["staff."] },
  data: { label: "Personal data", prefixes: ["account.", "retention."] },
  settings: { label: "Settings", prefixes: ["settings."] },
  blog: { label: "Blog", prefixes: ["blog."] },
  organizations: { label: "Organisations", prefixes: ["org."] },
} as const;

export type AuditCategory = keyof typeof AUDIT_CATEGORIES;

export function isAuditCategory(v: string | undefined): v is AuditCategory {
  return !!v && v in AUDIT_CATEGORIES;
}

const LABELS: Record<string, string> = {
  "account.exported": "Downloaded their data",
  "account.deleted": "Deleted their account",
  "retention.purge": "Deleted expired documents and answers",
  "document.viewed": "Opened a document",
  "payment.refund_requested": "Requested a refund",
  "staff.role_changed": "Changed a staff role",
  "staff.removed": "Removed someone from staff",
  "staff.mfa_reset": "Reset an authenticator",
  "settings.theme_changed": "Changed the site colours",
  "settings.theme_reset": "Reset the site colours",
  "case.assigned": "Assigned a case",
  "case.unassigned": "Unassigned a case",
  "blog.assigned": "Assigned a blog post",
  "blog.unassigned": "Removed a blog assignment",
  "blog.pull_request_opened": "Started a blog post in GitHub",
  "blog.published": "Published a blog post",
  "blog.unpublished": "Unpublished a blog post",
  "org.created": "Created an organisation",
  "org.member_invited": "Invited someone to an organisation",
  "org.invite_revoked": "Withdrew an organisation invitation",
  "org.member_joined": "Joined an organisation",
  "org.member_left": "Left an organisation",
  "org.member_removed": "Removed someone from an organisation",
  "org.role_changed": "Changed an organisation role",
  "org.cases_imported": "Imported travelers",
  "org.suspended": "Paused an organisation",
  "org.restored": "Restored an organisation",
  "org.billing_changed": "Changed an organisation's invoicing",
  "org.invoice_paid": "Invoice paid",
  "org.invoice_line_removed": "Took a case off an invoice",
  "org.exported": "Exported an organisation's cases",
  "settings.volume_tiers_changed": "Changed volume pricing",
};

/** Plain-language description of an audit action. */
export function auditActionLabel(action: string) {
  if (LABELS[action]) return LABELS[action];
  const caseAction = action.startsWith("case.") ? action.slice(5) : "";
  if (caseAction in CASE_ACTIONS) {
    return `Case: ${CASE_ACTIONS[caseAction as keyof typeof CASE_ACTIONS].label}`;
  }
  return action;
}

const actor = alias(profiles, "actor");
const targetProfile = alias(profiles, "target_profile");

export const AUDIT_PAGE_SIZE = 50;

/** Newest first. `before` pages back through older entries. */
export async function listAuditLogs(opts: { category: AuditCategory; before?: Date }) {
  const prefixes = AUDIT_CATEGORIES[opts.category].prefixes;
  const conditions: SQL[] = [];
  if (prefixes.length) {
    conditions.push(or(...prefixes.map((p) => like(auditLogs.action, `${p}%`)))!);
  }
  if (opts.before) conditions.push(lt(auditLogs.createdAt, opts.before));

  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      targetType: auditLogs.targetType,
      targetId: auditLogs.targetId,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
      actorEmail: actor.email,
      targetEmail: targetProfile.email,
    })
    .from(auditLogs)
    .leftJoin(actor, eq(auditLogs.actorUserId, actor.id))
    .leftJoin(
      targetProfile,
      and(eq(auditLogs.targetType, "profile"), eq(auditLogs.targetId, targetProfile.id)),
    )
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(AUDIT_PAGE_SIZE + 1);

  const more = rows.length > AUDIT_PAGE_SIZE;
  const page = rows.slice(0, AUDIT_PAGE_SIZE);
  return { rows: page, nextBefore: more ? page[page.length - 1].createdAt : null };
}

/** Short human summary of an entry's details. */
export function auditDetails(action: string, metadata: Record<string, unknown>): string {
  const m = metadata ?? {};
  if ((action.startsWith("case.") || action.startsWith("staff.role")) && m.from !== undefined) {
    return `${String(m.from ?? "none").replace(/_/g, " ")} → ${String(m.to ?? "none").replace(/_/g, " ")}`;
  }
  if (action === "account.deleted" || action === "retention.purge") {
    const docs = m.documents ?? m.documentCount;
    return docs !== undefined ? `${docs} document(s)` : "";
  }
  if (action === "staff.removed" && m.from) return `was ${String(m.from)}`;
  if (action === "case.assigned" && m.assignedToEmail) return `to ${String(m.assignedToEmail)}`;
  return "";
}

