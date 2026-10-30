import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { auditLogs, caseEvents, orders, payments, refunds } from "@etahelp/db";
import { PaystackGateway, type RefundStatus } from "@etahelp/payments";
import { db } from "@/lib/db";
import { queueCaseNotification } from "@/features/notifications/case-notifications";

export class RefundError extends Error {}

const FINAL: readonly RefundStatus[] = ["processed", "failed"];
const RANK: Record<RefundStatus, number> = {
  pending: 0,
  processing: 1,
  needs_attention: 1,
  processed: 2,
  failed: 2,
};

export async function getLatestRefundForCase(caseId: string) {
  const [row] = await db
    .select({
      id: refunds.id,
      status: refunds.status,
      amountMinor: refunds.amountMinor,
      currency: refunds.currency,
      reason: refunds.reason,
      lastError: refunds.lastError,
      createdAt: refunds.createdAt,
    })
    .from(refunds)
    .innerJoin(orders, eq(refunds.orderId, orders.id))
    // The case's main payment only; duplicate payments are listed separately.
    .where(and(eq(orders.caseId, caseId), inArray(orders.status, ["paid", "refunded"])))
    .orderBy(desc(refunds.createdAt))
    .limit(1);
  return row ?? null;
}

/**
 * Money received on a checkout that wasn't used (the case was paid through
 * another one): each needs refunding. Includes the latest refund status.
 */
export async function listDuplicatePayments(caseId: string) {
  const rows = await db
    .selectDistinct({
      orderId: orders.id,
      reference: orders.reference,
      amountMinor: orders.amountMinor,
      currency: orders.currency,
      status: orders.status,
    })
    .from(orders)
    .innerJoin(payments, and(eq(payments.orderId, orders.id), eq(payments.status, "successful")))
    .where(and(eq(orders.caseId, caseId), inArray(orders.status, ["cancelled", "refunded"])));
  if (rows.length === 0) return [];
  const refundRows = await db
    .select({ orderId: refunds.orderId, status: refunds.status, createdAt: refunds.createdAt })
    .from(refunds)
    .where(inArray(refunds.orderId, rows.map((r) => r.orderId)))
    .orderBy(desc(refunds.createdAt));
  return rows.map((r) => ({
    ...r,
    refundStatus: refundRows.find((x) => x.orderId === r.orderId)?.status ?? null,
  }));
}

/**
 * Staff-initiated full refund of a case's paid order.
 * The refund row is written before calling Paystack, so a webhook that
 * arrives early (or a crash after Paystack accepts) still reconciles.
 * Callers must check the `payments.refund` permission first.
 */
export async function requestRefund(input: {
  caseId: string;
  actorUserId: string;
  reason: string;
  /** Refund this specific order (a duplicate payment) instead of the paid one. */
  orderId?: string;
}) {
  const reason = input.reason.trim();
  if (!reason) throw new RefundError("Please give a reason for the refund.");
  if (reason.length > 2000) throw new RefundError("Reason is too long.");

  const created = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(
        input.orderId
          ? and(eq(orders.caseId, input.caseId), eq(orders.id, input.orderId), eq(orders.status, "cancelled"))
          : and(eq(orders.caseId, input.caseId), eq(orders.status, "paid")),
      )
      .for("update")
      .limit(1);
    if (!order) {
      throw new RefundError(
        input.orderId ? "That duplicate payment can't be refunded." : "This case has no paid order to refund.",
      );
    }
    if (input.orderId) {
      // Only refund money that actually arrived on that checkout.
      const [received] = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.orderId, order.id), eq(payments.status, "successful")))
        .limit(1);
      if (!received) throw new RefundError("No payment was received on that checkout.");
    }

    const open = await tx
      .select({ id: refunds.id })
      .from(refunds)
      .where(and(eq(refunds.orderId, order.id), ne(refunds.status, "failed")))
      .limit(1);
    if (open.length > 0) {
      throw new RefundError("A refund for this payment is already in progress or done.");
    }

    const [row] = await tx
      .insert(refunds)
      .values({
        orderId: order.id,
        provider: order.provider ?? "paystack",
        amountMinor: order.amountMinor,
        currency: order.currency,
        status: "pending",
        reason,
        requestedByUserId: input.actorUserId,
      })
      .returning({ id: refunds.id });

    await tx.insert(caseEvents).values({
      caseId: input.caseId,
      actorUserId: input.actorUserId,
      eventType: "refund_requested",
      metadata: {
        refundId: row.id,
        amountMinor: order.amountMinor,
        currency: order.currency,
        ...(input.orderId ? { duplicate: true, reference: order.reference } : {}),
      },
    });
    await tx.insert(auditLogs).values({
      actorUserId: input.actorUserId,
      action: "payment.refund_requested",
      targetType: "order",
      targetId: order.id,
      metadata: { refundId: row.id, amountMinor: order.amountMinor, reason, duplicate: !!input.orderId },
    });

    return { refundId: row.id, reference: order.reference };
  });

  try {
    const result = await new PaystackGateway().createRefund({
      reference: created.reference,
      merchantNote: `eTAhelp refund ${created.refundId}`,
    });
    await db
      .update(refunds)
      .set({ providerRefundId: result.providerRefundId, updatedAt: new Date() })
      .where(eq(refunds.id, created.refundId));
    // Status is advanced by webhooks; only move it here if still pending.
    if (result.status !== "pending") {
      await db
        .update(refunds)
        .set({ status: result.status, updatedAt: new Date() })
        .where(and(eq(refunds.id, created.refundId), eq(refunds.status, "pending")));
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(refunds)
      .set({ status: "failed", lastError: message, updatedAt: new Date() })
      .where(eq(refunds.id, created.refundId));
    throw new RefundError(`Paystack didn't accept the refund: ${message}`);
  }

  return created.refundId;
}

/**
 * Applies a signature-verified Paystack refund.* webhook. Safe to receive
 * twice or out of order: status only moves forward, and a final status
 * (processed / failed) is never overwritten.
 */
export async function applyRefundEvent(input: {
  transactionReference: string;
  status: RefundStatus;
  amountMinor: number;
  currency: string;
}) {
  // Set inside the transaction; acted on after it commits.
  const notify: { caseId: string | null; duplicate: boolean } = { caseId: null, duplicate: false };

  const outcome = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.reference, input.transactionReference))
      .for("update")
      .limit(1);
    if (!order) return "unknown_order" as const;

    const [latest] = await tx
      .select({ id: refunds.id, status: refunds.status })
      .from(refunds)
      .where(eq(refunds.orderId, order.id))
      .orderBy(desc(refunds.createdAt))
      .limit(1);

    let refundId: string;
    let from: RefundStatus | null = null;

    if (!latest || (latest.status === "failed" && input.status !== "failed")) {
      // Started outside the app (e.g. the Paystack dashboard).
      const [row] = await tx
        .insert(refunds)
        .values({
          orderId: order.id,
          provider: "paystack",
          amountMinor: input.amountMinor > 0 ? input.amountMinor : order.amountMinor,
          currency: input.currency || order.currency,
          status: input.status,
          reason: "Started from the Paystack dashboard",
        })
        .returning({ id: refunds.id });
      refundId = row.id;
    } else {
      from = latest.status;
      if (FINAL.includes(from) || RANK[input.status] < RANK[from] || input.status === from) {
        return "ignored" as const;
      }
      refundId = latest.id;
      await tx
        .update(refunds)
        .set({ status: input.status, updatedAt: new Date() })
        .where(eq(refunds.id, refundId));
    }

    if (input.status === "processed") {
      // A duplicate payment sits on a cancelled order; mark it refunded too.
      await tx
        .update(orders)
        .set({ status: "refunded" })
        .where(and(eq(orders.id, order.id), inArray(orders.status, ["paid", "cancelled"])));
    }

    if (order.caseId) {
      await tx.insert(caseEvents).values({
        caseId: order.caseId,
        eventType: `refund_${input.status}`,
        metadata: { refundId, from, amountMinor: input.amountMinor, currency: input.currency },
      });
      if (input.status === "processed") {
        notify.caseId = order.caseId;
        notify.duplicate = order.status === "cancelled";
      }
    }
    return "applied" as const;
  });

  if (notify.caseId) {
    queueCaseNotification(notify.caseId, notify.duplicate ? "duplicate_refund_processed" : "refund_processed");
  }
  return outcome;
}
