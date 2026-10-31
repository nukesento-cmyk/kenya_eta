import { eq } from "drizzle-orm";
import { staffMembers, staffRoleEnum } from "@etahelp/db";
import { db } from "@/lib/db";

export type StaffRole = (typeof staffRoleEnum.enumValues)[number];

export type Permission =
  | "cases.view" // see the queue, case status, timeline and payment status
  | "cases.answers" // read the traveler's questionnaire answers (passport details etc.)
  | "cases.review" // start review, request corrections, approve, complete, assign
  | "cases.cancel"
  | "cases.assign" // assign cases to any reviewer, not just yourself
  | "documents.view" // open uploaded passport scans etc.
  | "messages.view" // read case messages and internal notes
  | "messages.write"
  | "payments.view" // the payments list and totals
  | "payments.refund"
  | "staff.manage" // add or remove staff, change roles, reset authenticators
  | "settings.manage" // site appearance (colours)
  | "audit.view" // the audit log: who did what, when
  | "blog.preview" // read draft blog posts, see the blog's checks, work on assigned posts
  | "blog.manage" // add posts, assign them to writers, publish and unpublish
  | "organizations.view" // eTAhelp Business: see organisations, their members and cases
  | "organizations.manage"; // pause or restore an organisation's account

// One place that decides what each staff role can do. Pages and actions ask
// for a permission, never for a role. Each role gets only what its job needs:
// e.g. finance never sees passport details, support never opens documents.
const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  admin: [
    "cases.view",
    "cases.answers",
    "cases.review",
    "cases.cancel",
    "cases.assign",
    "documents.view",
    "messages.view",
    "messages.write",
    "payments.view",
    "payments.refund",
    "staff.manage",
    "settings.manage",
    "audit.view",
    "blog.preview",
    "blog.manage",
    "organizations.view",
    "organizations.manage",
  ],
  reviewer: [
    "cases.view",
    "cases.answers",
    "cases.review",
    "documents.view",
    "messages.view",
    "messages.write",
  ],
  // Talks to travelers about their case; can't open their documents.
  support: ["cases.view", "cases.answers", "messages.view", "messages.write", "organizations.view"],
  // Payments and refunds. Reads messages (refund requests arrive there) but
  // not answers or documents.
  // Sees organisations too, to follow up invoices and record bank transfers.
  finance: ["cases.view", "messages.view", "payments.view", "payments.refund", "organizations.view"],
  // Writes blog posts. Posts are files in the repository, published by an
  // admin merging the writer's pull request; in the app a writer can only
  // preview drafts. No access to cases, travelers or payments.
  writer: ["blog.preview"],
};

export const STAFF_ROLES = Object.keys(ROLE_PERMISSIONS) as StaffRole[];

/** Plain-language descriptions, shown to staff so they know what they can do. */
export const PERMISSION_LABELS: Record<Permission, string> = {
  "cases.view": "See the case queue, case status, timeline and payment status",
  "cases.answers": "Read travelers' questionnaire answers",
  "cases.review": "Review cases: assign, request corrections, approve, close",
  "cases.cancel": "Cancel cases",
  "cases.assign": "Assign cases to any reviewer",
  "documents.view": "Open uploaded documents (passport scans, photos)",
  "messages.view": "Read case messages and internal notes",
  "messages.write": "Message travelers and write internal notes",
  "payments.view": "See all payments and totals",
  "payments.refund": "Refund service fees",
  "staff.manage": "Add and remove staff, change roles, reset authenticators",
  "settings.manage": "Change the site's colours (Appearance)",
  "audit.view": "See the audit log of staff and account actions",
  "blog.preview": "Preview draft blog posts, see the blog's checks and work on posts assigned to them",
  "blog.manage": "Add blog posts, assign them to writers, and publish or unpublish them",
  "organizations.view": "See business customers (organisations), their members and cases",
  "organizations.manage": "Pause or restore an organisation's account",
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  admin: "Admin",
  reviewer: "Reviewer",
  support: "Support",
  finance: "Finance",
  writer: "Writer",
};

export function permissionsFor(role: StaffRole | null): readonly Permission[] {
  return role ? ROLE_PERMISSIONS[role] : [];
}

export async function getStaffRole(userId: string): Promise<StaffRole | null> {
  const [row] = await db
    .select({ role: staffMembers.role })
    .from(staffMembers)
    .where(eq(staffMembers.userId, userId))
    .limit(1);
  return row?.role ?? null;
}

export function roleHas(role: StaffRole | null, permission: Permission) {
  return !!role && ROLE_PERMISSIONS[role].includes(permission);
}

export class PermissionError extends Error {
  constructor(permission: Permission) {
    super(`Missing permission: ${permission}`);
  }
}
