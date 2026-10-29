import { and, asc, count, eq, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cases, profiles, serviceCatalog, staffMembers } from "@etahelp/db";
import { db } from "@/lib/db";
import type { CaseStatus } from "@/features/cases/workflow";

/** Queue tabs. "needs_action" = statuses where staff must do something next. */
export const QUEUE_FILTERS = {
  needs_action: {
    label: "Needs action",
    statuses: ["in_progress", "under_review", "handed_off"],
  },
  waiting_on_traveler: {
    label: "Waiting on traveler",
    statuses: ["awaiting_customer", "ready_for_handoff"],
  },
  unpaid: { label: "Unpaid", statuses: ["draft", "awaiting_payment"] },
  closed: { label: "Closed", statuses: ["completed", "cancelled"] },
} as const satisfies Record<
  string,
  { label: string; statuses: readonly CaseStatus[] }
>;

export type QueueFilter = keyof typeof QUEUE_FILTERS;

export function isQueueFilter(value: string | undefined): value is QueueFilter {
  return !!value && value in QUEUE_FILTERS;
}

const assignee = alias(profiles, "assignee");
const traveler = alias(profiles, "traveler");

/** Staff who can work on cases (their role can review), for the assign picker. */
export async function listAssignableStaff() {
  return db
    .select({ userId: staffMembers.userId, email: profiles.email, fullName: profiles.fullName, role: staffMembers.role })
    .from(staffMembers)
    .innerJoin(profiles, eq(staffMembers.userId, profiles.id))
    .where(inArray(staffMembers.role, ["admin", "reviewer"]))
    .orderBy(asc(profiles.email));
}

export async function listCaseQueue(
  filter: QueueFilter,
  opts: { mineOnly?: string; unassignedOnly?: boolean } = {},
) {
  const statuses = [...QUEUE_FILTERS[filter].statuses];
  return db
    .select({
      id: cases.id,
      status: cases.status,
      createdAt: cases.createdAt,
      updatedAt: cases.updatedAt,
      serviceName: serviceCatalog.name,
      travelerEmail: traveler.email,
      assigneeEmail: assignee.email,
    })
    .from(cases)
    .innerJoin(traveler, eq(cases.ownerUserId, traveler.id))
    .leftJoin(assignee, eq(cases.assignedToUserId, assignee.id))
    .leftJoin(serviceCatalog, eq(cases.serviceCatalogId, serviceCatalog.id))
    .where(
      and(
        inArray(cases.status, statuses),
        isNull(cases.deletedAt),
        opts.mineOnly ? eq(cases.assignedToUserId, opts.mineOnly) : undefined,
        opts.unassignedOnly ? isNull(cases.assignedToUserId) : undefined,
      ),
    )
    // Oldest untouched first: whoever has waited longest gets seen first.
    .orderBy(asc(cases.updatedAt))
    .limit(200);
}

export async function countCasesByFilter() {
  const rows = await db
    .select({ status: cases.status, n: count() })
    .from(cases)
    .where(isNull(cases.deletedAt))
    .groupBy(cases.status);

  const byStatus = new Map(rows.map((r) => [r.status, Number(r.n)]));
  return Object.fromEntries(
    (Object.keys(QUEUE_FILTERS) as QueueFilter[]).map((key) => [
      key,
      QUEUE_FILTERS[key].statuses.reduce(
        (sum, s) => sum + (byStatus.get(s) ?? 0),
        0,
      ),
    ]),
  ) as Record<QueueFilter, number>;
}

export async function getProfileEmail(userId: string | null) {
  if (!userId) return null;
  const [row] = await db
    .select({ email: profiles.email })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);
  return row?.email ?? null;
}

export async function assignCase(caseId: string, staffUserId: string | null) {
  await db
    .update(cases)
    // updatedAt is left alone so assigning doesn't reset the queue position.
    .set({ assignedToUserId: staffUserId })
    .where(eq(cases.id, caseId));
}
