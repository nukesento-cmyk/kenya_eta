import { eq } from "drizzle-orm";
import { staffMembers, staffRoleEnum } from "@etahelp/db";
import { db } from "@/lib/db";

export type StaffRole = (typeof staffRoleEnum.enumValues)[number];

export type Permission =
  | "cases.view" // see the queue, case details and answers
  | "cases.review" // start review, request corrections, approve, complete, assign
  | "cases.cancel"
  | "documents.view" // open uploaded passport scans etc.
  | "messages.write"
  | "payments.view"
  | "payments.refund"
  | "staff.manage";

// One place that decides what each staff role can do. Pages and actions ask
// for a permission, never for a role.
const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  admin: [
    "cases.view",
    "cases.review",
    "cases.cancel",
    "documents.view",
    "messages.write",
    "payments.view",
    "payments.refund",
    "staff.manage",
  ],
  reviewer: ["cases.view", "cases.review", "documents.view", "messages.write"],
  // Support can talk to travelers but can't open their documents.
  support: ["cases.view", "messages.write"],
  finance: ["cases.view", "payments.view", "payments.refund"],
};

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
