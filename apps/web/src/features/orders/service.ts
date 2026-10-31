import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, lte, or } from "drizzle-orm";
import {
  caseEvents,
  cases,
  orders,
  priceVersions,
  serviceCatalog,
} from "@etahelp/db";
import { validateAnswers } from "@etahelp/validation";
import { PaystackGateway } from "@etahelp/payments";
import { db } from "@/lib/db";
import {
  getCaseForUser,
  isDocumentAuthorized,
} from "@/features/cases/service";
import { getCaseTraveler, orgPaymentBlock } from "@/features/org/cases";
import { invoiceEligibility, orgPrice } from "@/features/org/billing";

export interface CreateOrderInput {
  ownerUserId: string;
  /** Ignored: the brand is taken from the case row. Kept for compatibility. */
  brandId?: string;
  caseId: string;
  /** Ignored: the service is taken from the case's requirement set. */
  serviceCode?: string;
  customerEmail: string;
  returnUrl: string;
  /** Terms + refund policy version the traveler agreed to at checkout. */
  termsVersion: string;
}

/** Case statuses from which a traveler may start (or retry) payment. */
export const PAYABLE_CASE_STATUSES = ["draft", "awaiting_payment"] as const;

export class CheckoutError extends Error {}

/** The price in force right now: newest effective_from that has started and not ended. */
export async function getActivePrice(brandId: string, serviceCode: string) {
  const now = new Date();
  const [row] = await db
    .select({
      amountMinor: priceVersions.amountMinor,
      currency: priceVersions.currency,
      serviceName: serviceCatalog.name,
    })
    .from(priceVersions)
    .innerJoin(
      serviceCatalog,
      eq(priceVersions.serviceCatalogId, serviceCatalog.id),
    )
    .where(
      and(
        eq(priceVersions.brandId, brandId),
        eq(serviceCatalog.code, serviceCode),
        lte(priceVersions.effectiveFrom, now),
        or(
          isNull(priceVersions.effectiveUntil),
          gt(priceVersions.effectiveUntil, now),
        ),
      ),
    )
    .orderBy(desc(priceVersions.effectiveFrom))
    .limit(1);
  return row ?? null;
}

/** The order that pays for the case: paid up front, or charged to an organisation's invoice. */
export async function getPaidOrderForCase(caseId: string) {
  const [row] = await db
    .select({ id: orders.id, reference: orders.reference, status: orders.status, invoiceId: orders.invoiceId })
    .from(orders)
    .where(and(eq(orders.caseId, caseId), inArray(orders.status, ["paid", "invoiced"])))
    .limit(1);
  return row ?? null;
}

/**
 * Everything the case page and checkout need to decide whether the
 * traveler can pay, computed on the server from the database.
 */
export async function getCheckoutState(caseId: string, userId: string) {
  const row = await getCaseForUser(caseId, userId);
  if (!row) return null;

  const [validation, paidOrder, basePrice, traveler] = await Promise.all([
    validateAnswers(row.definition, row.answers, {
      caseId,
      fileLookup: { isAuthorizedForCase: isDocumentAuthorized },
    }),
    getPaidOrderForCase(caseId),
    row.serviceCode
      ? getActivePrice(row.brandId, row.serviceCode)
      : Promise.resolve(null),
    row.organizationId ? getCaseTraveler(caseId) : Promise.resolve(null),
  ]);
  // eTAhelp Business: volume pricing for the organisation's next case.
  // Always the same shape, so pages can read percentOff without narrowing.
  const price = !basePrice
    ? null
    : row.organizationId
      ? await orgPrice(row.organizationId, basePrice)
      : { ...basePrice, baseAmountMinor: basePrice.amountMinor, percentOff: 0, nth: 0 };
  // eTAhelp Business: the traveler must have confirmed these exact details.
  const blockedReason = traveler ? orgPaymentBlock(traveler, row.answers) : null;

  const statusPayable = (PAYABLE_CASE_STATUSES as readonly string[]).includes(
    row.status,
  );
  const canPay = statusPayable && validation.valid && !paidOrder && !!price && !blockedReason;
  // With invoicing turned on, "Pay" becomes "Add to invoice" when it fits the credit limit.
  const invoicing = row.organizationId && canPay && price ? await invoiceEligibility(row.organizationId, price.amountMinor) : null;

  return {
    caseRow: row,
    answersComplete: validation.valid,
    issues: validation.issues,
    paidOrder,
    price,
    traveler,
    blockedReason,
    canPay,
    /** null: not an invoicing organisation (or can't pay yet). */
    invoicing,
  };
}

export async function createOrderAndCheckout(input: CreateOrderInput) {
  const state = await getCheckoutState(input.caseId, input.ownerUserId);
  if (!state) throw new CheckoutError("Case not found");
  if (state.paidOrder) throw new CheckoutError("This case is already paid");
  if (!state.answersComplete) {
    throw new CheckoutError("Complete all required answers before paying");
  }
  if (!state.price) {
    throw new CheckoutError(`No active price for ${state.caseRow.serviceCode}`);
  }
  if (state.blockedReason) throw new CheckoutError(state.blockedReason);
  if (!state.canPay) {
    throw new CheckoutError(
      `Case cannot be paid in status "${state.caseRow.status}"`,
    );
  }

  const caseRow = state.caseRow;
  const price = state.price;
  if (price.currency !== "KES" && price.currency !== "USD") {
    throw new CheckoutError(`Unsupported currency ${price.currency}`);
  }
  const currency = price.currency;
  const reference = `ETA-${randomUUID()}`;

  // Order + case transition are recorded together, before we talk to Paystack.
  const order = await db.transaction(async (tx) => {
    // Starting again replaces any earlier, unfinished checkout for this case.
    // (If that one still gets paid, the webhook accepts it and voids this one.)
    await tx
      .update(orders)
      .set({ status: "cancelled" })
      .where(and(eq(orders.caseId, caseRow.id), eq(orders.status, "pending")));

    const [created] = await tx
      .insert(orders)
      .values({
        brandId: caseRow.brandId,
        caseId: caseRow.id,
        ownerUserId: input.ownerUserId,
        // Organisation cases are billed to the organisation (receipt, Billing page).
        organizationId: caseRow.organizationId,
        status: "pending",
        amountMinor: price.amountMinor,
        currency,
        provider: "paystack",
        reference,
        termsVersion: input.termsVersion,
      })
      .returning({ id: orders.id, reference: orders.reference });

    const moved = await tx
      .update(cases)
      .set({ status: "awaiting_payment", updatedAt: new Date() })
      .where(and(eq(cases.id, caseRow.id), eq(cases.status, "draft")))
      .returning({ id: cases.id });

    await tx.insert(caseEvents).values({
      caseId: caseRow.id,
      actorUserId: input.ownerUserId,
      eventType: "checkout_started",
      fromStatus: moved.length ? "draft" : null,
      toStatus: moved.length ? "awaiting_payment" : null,
      metadata: { reference, amountMinor: price.amountMinor, currency },
    });

    return created;
  });

  try {
    const checkout = await new PaystackGateway().createCheckout({
      orderId: order.id,
      reference: order.reference,
      amountMinor: price.amountMinor,
      currency,
      customerEmail: input.customerEmail,
      returnUrl: input.returnUrl,
    });
    return {
      orderId: order.id,
      reference: order.reference,
      checkoutUrl: checkout.checkoutUrl,
    };
  } catch (err) {
    // Paystack never created a transaction for this reference.
    await db
      .update(orders)
      .set({ status: "failed" })
      .where(and(eq(orders.id, order.id), inArray(orders.status, ["pending"])));
    throw err;
  }
}
