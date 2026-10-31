import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { caseEvents, cases, orders, payments } from "@etahelp/db";
import { queueCaseNotification } from "@/features/notifications/case-notifications";
import { applyRefundEvent } from "@/features/refunds/service";
import { settleInvoiceInTx } from "@/features/org/billing";
import { toRefundStatus } from "@etahelp/payments";

type PaystackEvent = {
  event: string;
  data: {
    id: number | string;
    reference: string;
    amount: number;
    currency: string;
    status: string;
  };
};

function signatureIsValid(raw: string, signature: string, secret: string) {
  const expected = Buffer.from(
    createHmac("sha512", secret).update(raw).digest("hex"),
  );
  const received = Buffer.from(signature);
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

export async function POST(request: Request) {
  // Fail closed: with an empty secret anyone could forge a valid signature.
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    console.error("[paystack-webhook] PAYSTACK_SECRET_KEY is not set");
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const raw = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  if (!signature || !signatureIsValid(raw, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(raw) as PaystackEvent;
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }

  if (event.event?.startsWith("refund.")) {
    // Refund webhooks identify the refund by the original transaction reference.
    const d = (event.data ?? {}) as unknown as {
      transaction_reference?: string;
      status?: string;
      amount?: string | number;
      currency?: string;
    };
    const status = toRefundStatus(
      String(d.status ?? event.event.slice("refund.".length)),
    );
    if (!d.transaction_reference || !status) {
      return NextResponse.json({ ok: true, ignored: event.event });
    }
    const outcome = await applyRefundEvent({
      transactionReference: d.transaction_reference,
      status,
      amountMinor: Number(d.amount ?? 0),
      currency: String(d.currency ?? ""),
    });
    if (outcome === "unknown_order") {
      console.warn(`[paystack-webhook] refund for unknown reference ${d.transaction_reference}`);
    }
    return NextResponse.json({ ok: true, outcome });
  }

  if (event.event !== "charge.success" || event.data?.status !== "success") {
    return NextResponse.json({ ok: true, ignored: event.event });
  }

  const { reference, amount, currency, id } = event.data;
  const providerEventId = String(id);

  // Everything below commits or rolls back together, so a crash halfway
  // can't leave a payment recorded but the order/case not updated.
  // Set inside the transaction; read after it commits.
  const confirmed: { caseId: string | null } = { caseId: null };
  const outcome = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.reference, reference))
      .for("update")
      .limit(1);
    if (!order) return "unknown_order" as const;

    const mismatch =
      order.amountMinor !== amount || order.currency !== currency;

    // Idempotency: unique (provider, provider_event_id). A redelivered
    // webhook inserts nothing and we stop here.
    const inserted = await tx
      .insert(payments)
      .values({
        orderId: order.id,
        provider: "paystack",
        providerEventId,
        amountMinor: amount,
        currency,
        status: mismatch ? "failed" : "successful",
        rawPayload: {
          event: event.event,
          reference,
          amount,
          currency,
          ...(mismatch
            ? {
                mismatch: {
                  expectedAmountMinor: order.amountMinor,
                  expectedCurrency: order.currency,
                },
              }
            : {}),
        },
      })
      .onConflictDoNothing()
      .returning({ id: payments.id });
    if (inserted.length === 0) return "duplicate" as const;

    if (mismatch) {
      // Money moved but not the amount we asked for: don't fulfil.
      // Leave the order pending for staff to refund or reconcile.
      if (order.caseId) {
        await tx.insert(caseEvents).values({
          caseId: order.caseId,
          eventType: "payment_amount_mismatch",
          metadata: {
            reference,
            receivedAmountMinor: amount,
            receivedCurrency: currency,
            expectedAmountMinor: order.amountMinor,
            expectedCurrency: order.currency,
          },
        });
      }
      return "mismatch" as const;
    }

    // Double payment: the traveler paid another checkout for this case first
    // (e.g. two open payment pages). Record it for a refund; don't fulfil twice.
    if (order.caseId) {
      const [otherPaid] = await tx
        .select({ id: orders.id })
        .from(orders)
        // "invoiced": already charged to an organisation's invoice.
        .where(and(eq(orders.caseId, order.caseId), inArray(orders.status, ["paid", "invoiced"]), ne(orders.id, order.id)))
        .limit(1);
      if (otherPaid) {
        await tx.insert(caseEvents).values({
          caseId: order.caseId,
          eventType: "payment_needs_refund",
          metadata: { reference, amountMinor: amount, currency, reason: "case_already_paid" },
        });
        confirmed.caseId = order.caseId;
        return "needs_refund" as const;
      }
    }

    // A checkout the traveler replaced is "cancelled", but if it's the one
    // they actually paid, accept it: the money arrived and nothing else is paid.
    const paid = await tx
      .update(orders)
      .set({ status: "paid" })
      .where(and(eq(orders.id, order.id), inArray(orders.status, ["pending", "cancelled"])))
      .returning({ id: orders.id });
    if (paid.length === 0) return "already_paid" as const;
    // eTAhelp Business: a payment for a monthly invoice, not a case.
    if (!order.caseId && order.settlesInvoiceId) {
      await settleInvoiceInTx(tx, order.settlesInvoiceId);
      return "invoice_paid" as const;
    }
    if (order.caseId) {
      // Any other open checkout for this case is now void.
      await tx
        .update(orders)
        .set({ status: "cancelled" })
        .where(and(eq(orders.caseId, order.caseId), eq(orders.status, "pending")));
    }

    if (order.caseId) {
      const [current] = await tx
        .select({ status: cases.status })
        .from(cases)
        .where(eq(cases.id, order.caseId))
        .for("update")
        .limit(1);

      const fromStatus =
        current &&
        (current.status === "draft" || current.status === "awaiting_payment")
          ? current.status
          : null;
      if (fromStatus) {
        await tx
          .update(cases)
          .set({ status: "in_progress", updatedAt: new Date() })
          .where(eq(cases.id, order.caseId));
      }

      await tx.insert(caseEvents).values({
        caseId: order.caseId,
        eventType: "payment_confirmed",
        fromStatus,
        toStatus: fromStatus ? "in_progress" : null,
        metadata: { reference, amountMinor: amount, currency },
      });
    }
    confirmed.caseId = order.caseId;
    return "paid" as const;
  });

  if (outcome === "paid" && confirmed.caseId) {
    queueCaseNotification(confirmed.caseId, "payment_confirmed");
  }
  if (outcome === "needs_refund" && confirmed.caseId) {
    queueCaseNotification(confirmed.caseId, "payment_needs_refund");
  }

  if (outcome === "unknown_order" || outcome === "mismatch" || outcome === "needs_refund") {
    console.warn(`[paystack-webhook] ${outcome} for reference ${reference}`);
  }

  // Always 200 once the signature is valid, otherwise Paystack keeps retrying
  // events we have deliberately decided not to act on.
  return NextResponse.json({ ok: true, outcome });
}
