import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { orders, profiles, refunds, serviceCatalog, cases } from "@etahelp/db";
import { db } from "@/lib/db";

/** Tabs on the payments page. "pending" includes abandoned checkouts. */
export const PAYMENT_FILTERS = {
  paid: { label: "Paid", statuses: ["paid"] },
  refunded: { label: "Refunded", statuses: ["refunded"] },
  invoiced: { label: "On invoice", statuses: ["invoiced"] },
  pending: { label: "Not completed", statuses: ["pending", "failed", "cancelled"] },
  all: { label: "All", statuses: ["pending", "paid", "invoiced", "failed", "refunded", "cancelled"] },
} as const;

export type PaymentFilter = keyof typeof PAYMENT_FILTERS;

export function isPaymentFilter(value: string | undefined): value is PaymentFilter {
  return !!value && value in PAYMENT_FILTERS;
}

/** Orders for finance: no answers or documents, just money and status. */
export async function listPayments(filter: PaymentFilter) {
  const rows = await db
    .select({
      id: orders.id,
      reference: orders.reference,
      status: orders.status,
      amountMinor: orders.amountMinor,
      currency: orders.currency,
      createdAt: orders.createdAt,
      caseId: orders.caseId,
      travelerEmail: profiles.email,
      serviceName: serviceCatalog.name,
    })
    .from(orders)
    .innerJoin(profiles, eq(orders.ownerUserId, profiles.id))
    .leftJoin(cases, eq(orders.caseId, cases.id))
    .leftJoin(serviceCatalog, eq(cases.serviceCatalogId, serviceCatalog.id))
    .where(inArray(orders.status, [...PAYMENT_FILTERS[filter].statuses]))
    .orderBy(desc(orders.createdAt))
    .limit(200);

  const refundRows =
    rows.length === 0
      ? []
      : await db
          .select({ orderId: refunds.orderId, status: refunds.status, createdAt: refunds.createdAt })
          .from(refunds)
          .where(inArray(refunds.orderId, rows.map((r) => r.id)))
          .orderBy(desc(refunds.createdAt));

  return rows.map((r) => ({
    ...r,
    refundStatus: refundRows.find((x) => x.orderId === r.id)?.status ?? null,
  }));
}

/** Money received and refunded per currency over the last `days` days. */
export async function paymentTotals(days: number) {
  const since = new Date(Date.now() - days * 24 * 3_600_000);
  const [paid, refunded] = await Promise.all([
    db
      .select({
        currency: orders.currency,
        paidMinor: sql<number>`coalesce(sum(${orders.amountMinor}), 0)::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(orders)
      .where(and(inArray(orders.status, ["paid", "refunded"]), gte(orders.createdAt, since)))
      .groupBy(orders.currency),
    db
      .select({
        currency: refunds.currency,
        refundedMinor: sql<number>`coalesce(sum(${refunds.amountMinor}), 0)::int`,
      })
      .from(refunds)
      .where(and(eq(refunds.status, "processed"), gte(refunds.updatedAt, since)))
      .groupBy(refunds.currency),
  ]);
  return paid.map((p) => ({
    currency: p.currency,
    count: Number(p.count),
    paidMinor: Number(p.paidMinor),
    refundedMinor: Number(refunded.find((r) => r.currency === p.currency)?.refundedMinor ?? 0),
  }));
}
