/**
 * eTAhelp Business billing: automatic volume pricing, and monthly invoices for
 * organisations that staff have trusted with credit.
 *
 * - Volume tiers: the n-th case an organisation pays for (or invoices) in a
 *   Nairobi calendar month gets the tier's discount. Admins edit the tiers.
 * - Invoices: with invoicing on, "Pay" becomes "Add to invoice": the case goes
 *   to our team straight away and is charged to the month's open invoice,
 *   within the credit limit. On the 1st the invoice is issued (total frozen,
 *   due in 14 days) and emailed; it's paid by Paystack from /org/billing, or
 *   marked paid by finance for a bank transfer.
 */
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNotNull, lt, lte, ne, sql } from "drizzle-orm";
import {
  appSettings,
  auditLogs,
  caseEvents,
  caseTravelers,
  cases,
  invoices,
  orders,
  organizationMembers,
  organizations,
  profiles,
  type InvoiceStatus,
} from "@etahelp/db";
import { PaystackGateway } from "@etahelp/payments";
import { db } from "@/lib/db";
import { getActiveBrand } from "@/lib/brand-resolver";
import { absoluteUrl } from "@/lib/site-url";
import {
  creditCheck,
  discounted,
  DEFAULT_VOLUME_TIERS,
  INVOICE_DUE_DAYS,
  invoiceNumber,
  nairobiMonth,
  normaliseTiers,
  parseTiers,
  tierFor,
  type VolumeTier,
} from "@/lib/org/pricing";
import { enqueueEmail, sendOutboxEmail } from "@/features/notifications/outbox";
import { queueCaseNotification } from "@/features/notifications/case-notifications";
import { getMembership, getMemberships, OrgError } from "./organizations";

const TIERS_KEY = "volume_tiers";
const DAY_MS = 24 * 60 * 60 * 1000;
/** Orders that count towards the month's volume. */
const COUNTED = ["paid", "invoiced", "refunded"] as const;

// ─── Volume pricing ──────────────────────────────────────────────

export async function getVolumeTiers(): Promise<VolumeTier[]> {
  const [row] = await db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, TIERS_KEY)).limit(1);
  return parseTiers(row?.value);
}

export async function saveVolumeTiers(actorUserId: string, input: VolumeTier[]) {
  let tiers: VolumeTier[];
  try {
    tiers = normaliseTiers(input);
  } catch (err) {
    throw new OrgError((err as Error).message);
  }
  const value = JSON.stringify(tiers);
  await db.transaction(async (tx) => {
    await tx
      .insert(appSettings)
      .values({ key: TIERS_KEY, value, updatedByUserId: actorUserId })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedByUserId: actorUserId, updatedAt: new Date() } });
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "settings.volume_tiers_changed",
      targetType: "brand",
      metadata: { tiers },
    });
  });
  return tiers;
}

export { DEFAULT_VOLUME_TIERS };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
/**
 * Where a read runs: the shared client, or an open transaction. The pool has
 * one connection, so a read made with `db` inside a transaction waits forever
 * for the connection the transaction holds. Inside one, always pass `tx`.
 */
type Reader = Pick<Tx, "select">;

/** Cases the organisation has paid for or invoiced this month (Nairobi time). */
export async function casesThisMonth(organizationId: string, now = new Date()) {
  const { start, end } = nairobiMonth(now);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(orders)
    .where(
      and(
        eq(orders.organizationId, organizationId),
        isNotNull(orders.caseId),
        inArray(orders.status, [...COUNTED]),
        gte(orders.createdAt, start),
        lt(orders.createdAt, end),
      ),
    );
  return n;
}

/** The price for the organisation's next case, with any volume discount. */
export async function orgPrice<T extends { amountMinor: number; currency: string }>(organizationId: string, base: T) {
  const [tiers, sofar] = await Promise.all([getVolumeTiers(), casesThisMonth(organizationId)]);
  const nth = sofar + 1;
  const tier = tierFor(nth, tiers);
  return {
    ...base,
    baseAmountMinor: base.amountMinor,
    amountMinor: tier ? discounted(base.amountMinor, tier.percentOff) : base.amountMinor,
    percentOff: tier?.percentOff ?? 0,
    nth,
  };
}

// ─── Invoicing settings (staff) ───────────────────────────────────

export async function getOrgBillingSettings(organizationId: string, q: Reader = db) {
  const [row] = await q
    .select({
      invoiceBilling: organizations.invoiceBilling,
      creditLimitMinor: organizations.creditLimitMinor,
      billingEmail: organizations.billingEmail,
      suspendedAt: organizations.suspendedAt,
    })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  return row ?? null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function setOrgBilling(
  actorUserId: string,
  organizationId: string,
  input: { invoiceBilling: boolean; creditLimitMajor: string; billingEmail: string },
) {
  const limit = input.creditLimitMajor.trim() ? Math.round(Number(input.creditLimitMajor.replace(/[, ]/g, "")) * 100) : null;
  if (limit !== null && (!Number.isFinite(limit) || limit < 0 || limit > 1_000_000_000_00)) {
    throw new OrgError("Enter the credit limit as an amount, e.g. 100000.");
  }
  if (input.invoiceBilling && !limit) throw new OrgError("Set a credit limit to turn on invoicing.");
  const billingEmail = input.billingEmail.trim().toLowerCase() || null;
  if (billingEmail && !EMAIL.test(billingEmail)) throw new OrgError("Enter a valid billing email, or leave it empty.");
  await db.transaction(async (tx) => {
    await tx
      .update(organizations)
      .set({ invoiceBilling: input.invoiceBilling, creditLimitMinor: limit, billingEmail })
      .where(eq(organizations.id, organizationId));
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "org.billing_changed",
      targetType: "organization",
      targetId: organizationId,
      metadata: { invoiceBilling: input.invoiceBilling, creditLimitMinor: limit, billingEmail },
    });
  });
}

// ─── Invoices ─────────────────────────────────────────────────────

/** What's owed on open and issued invoices, and whether any is overdue. */
export async function owedAndOverdue(organizationId: string, now = new Date(), q: Reader = db) {
  const [owed] = await q
    .select({ minor: sql<number>`coalesce(sum(${orders.amountMinor}), 0)::int` })
    .from(orders)
    .innerJoin(invoices, eq(orders.invoiceId, invoices.id))
    .where(and(eq(invoices.organizationId, organizationId), inArray(invoices.status, ["open", "issued"]), eq(orders.status, "invoiced")));
  const [late] = await q
    .select({ id: invoices.id })
    .from(invoices)
    .where(and(eq(invoices.organizationId, organizationId), eq(invoices.status, "issued"), lt(invoices.dueAt, now)))
    .limit(1);
  return { owedMinor: owed.minor, overdue: !!late };
}

/**
 * Whether a case of this price can go on the invoice now, and why not.
 * null when the organisation doesn't pay by invoice at all.
 */
export async function invoiceEligibility(
  organizationId: string,
  newMinor: number,
  q: Reader = db,
): Promise<null | { ok: true } | { ok: false; reason: string }> {
  const settings = await getOrgBillingSettings(organizationId, q);
  if (!settings?.invoiceBilling) return null;
  if (settings.suspendedAt) return { ok: false as const, reason: "Your organisation's account is paused." };
  const { owedMinor, overdue } = await owedAndOverdue(organizationId, new Date(), q);
  return creditCheck({ owedMinor, newMinor, limitMinor: settings.creditLimitMinor, overdue });
}

/**
 * "Add to invoice": the case goes to our team now and is charged to this
 * month's invoice. Same checks as paying (complete answers, the traveler's
 * confirmation, the price), plus the credit limit.
 */
export async function addCaseToInvoice(userId: string, caseId: string, termsVersion: string) {
  // Imported here: orders/service imports this module's pricing.
  const { getCheckoutState } = await import("@/features/orders/service");
  const state = await getCheckoutState(caseId, userId);
  if (!state || !state.caseRow.organizationId) throw new OrgError("Case not found.");
  const m = await getMembership(userId);
  if (!m || m.organizationId !== state.caseRow.organizationId) throw new OrgError("Case not found.");
  if (state.blockedReason) throw new OrgError(state.blockedReason);
  if (!state.canPay || !state.price) throw new OrgError("This case can't be charged yet. Complete every section first.");
  const price = state.price;
  const caseRow = state.caseRow;
  const orgId = caseRow.organizationId!;

  const { start, end, key } = nairobiMonth(new Date());
  await db.transaction(async (tx) => {
    // One charge at a time per organisation, so two cases can't both slip under the limit.
    await tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, orgId)).for("update");
    const eligible = await invoiceEligibility(orgId, price.amountMinor, tx);
    if (!eligible) throw new OrgError("Invoicing isn't turned on for your organisation.");
    if (!eligible.ok) throw new OrgError(eligible.reason);

    await tx
      .insert(invoices)
      .values({ organizationId: orgId, number: invoiceNumber(key), currency: price.currency, periodStart: start, periodEnd: end })
      .onConflictDoNothing({ target: [invoices.organizationId, invoices.periodStart, invoices.currency] });
    const [invoice] = await tx
      .select({ id: invoices.id, status: invoices.status, number: invoices.number })
      .from(invoices)
      .where(and(eq(invoices.organizationId, orgId), eq(invoices.periodStart, start), eq(invoices.currency, price.currency)))
      .limit(1);
    if (!invoice || invoice.status !== "open") throw new OrgError("This month's invoice is closed. Pay for the case instead.");

    await tx.update(orders).set({ status: "cancelled" }).where(and(eq(orders.caseId, caseRow.id), eq(orders.status, "pending")));
    await tx.insert(orders).values({
      brandId: caseRow.brandId,
      caseId: caseRow.id,
      ownerUserId: userId,
      organizationId: orgId,
      status: "invoiced",
      amountMinor: price.amountMinor,
      currency: price.currency,
      reference: `INVL-${randomUUID()}`,
      termsVersion,
      invoiceId: invoice.id,
    });
    const moved = await tx
      .update(cases)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(and(eq(cases.id, caseRow.id), inArray(cases.status, ["draft", "awaiting_payment"])))
      .returning({ id: cases.id });
    await tx.insert(caseEvents).values({
      caseId: caseRow.id,
      actorUserId: userId,
      eventType: "added_to_invoice",
      fromStatus: moved.length ? caseRow.status : null,
      toStatus: moved.length ? "in_progress" : null,
      metadata: { invoice: invoice.number, amountMinor: price.amountMinor, currency: price.currency },
    });
  });
  queueCaseNotification(caseRow.id, "added_to_invoice");
}

export async function listInvoices(organizationId: string) {
  return db
    .select({
      id: invoices.id,
      number: invoices.number,
      status: invoices.status,
      currency: invoices.currency,
      periodStart: invoices.periodStart,
      totalMinor: invoices.totalMinor,
      dueAt: invoices.dueAt,
      paidAt: invoices.paidAt,
      lineTotal: sql<number>`(select coalesce(sum(${orders.amountMinor}), 0)::int from ${orders} where ${orders.invoiceId} = ${invoices.id} and ${orders.status} = 'invoiced')`,
      lines: sql<number>`(select count(*)::int from ${orders} where ${orders.invoiceId} = ${invoices.id} and ${orders.status} = 'invoiced')`,
    })
    .from(invoices)
    .where(and(eq(invoices.organizationId, organizationId), ne(invoices.status, "void")))
    .orderBy(desc(invoices.periodStart));
}

/** An invoice with its lines. Callers check who may see it. */
export async function getInvoice(id: string) {
  const [inv] = await db
    .select({
      id: invoices.id,
      number: invoices.number,
      status: invoices.status,
      currency: invoices.currency,
      periodStart: invoices.periodStart,
      periodEnd: invoices.periodEnd,
      totalMinor: invoices.totalMinor,
      issuedAt: invoices.issuedAt,
      dueAt: invoices.dueAt,
      paidAt: invoices.paidAt,
      paidMethod: invoices.paidMethod,
      paidNote: invoices.paidNote,
      organizationId: organizations.id,
      organizationName: organizations.name,
      billingEmail: organizations.billingEmail,
    })
    .from(invoices)
    .innerJoin(organizations, eq(invoices.organizationId, organizations.id))
    .where(eq(invoices.id, id))
    .limit(1);
  if (!inv) return null;
  const lines = await db
    .select({
      orderId: orders.id,
      caseId: orders.caseId,
      amountMinor: orders.amountMinor,
      createdAt: orders.createdAt,
      travelerName: caseTravelers.fullName,
      addedBy: profiles.email,
    })
    .from(orders)
    .leftJoin(caseTravelers, eq(caseTravelers.caseId, orders.caseId))
    .leftJoin(profiles, eq(orders.ownerUserId, profiles.id))
    .where(and(eq(orders.invoiceId, id), eq(orders.status, "invoiced")))
    .orderBy(asc(orders.createdAt));
  const total = inv.totalMinor ?? lines.reduce((s, l) => s + l.amountMinor, 0);
  return { ...inv, lines, total, overdue: inv.status === "issued" && !!inv.dueAt && inv.dueAt.getTime() < Date.now() };
}

async function billingRecipients(organizationId: string, billingEmail: string | null) {
  if (billingEmail) return [billingEmail];
  const owners = await db
    .select({ email: profiles.email })
    .from(organizationMembers)
    .innerJoin(profiles, eq(organizationMembers.userId, profiles.id))
    .where(and(eq(organizationMembers.organizationId, organizationId), eq(organizationMembers.role, "owner")));
  return owners.map((o) => o.email);
}

const money = (minor: number, currency: string) => new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(minor / 100);

/**
 * Daily job: invoices whose month has ended are issued (total frozen, due in
 * 14 days) and emailed; empty ones are voided. Safe to run any number of times.
 */
export async function issueDueInvoices(now = new Date()) {
  const due = await db
    .select({ id: invoices.id })
    .from(invoices)
    .where(and(eq(invoices.status, "open"), lte(invoices.periodEnd, now)));
  let issued = 0;
  let voided = 0;
  for (const { id } of due) {
    const result = await db.transaction(async (tx) => {
      const [inv] = await tx.select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.status, "open"))).for("update").limit(1);
      if (!inv) return null;
      const [{ total }] = await tx
        .select({ total: sql<number>`coalesce(sum(${orders.amountMinor}), 0)::int` })
        .from(orders)
        .where(and(eq(orders.invoiceId, id), eq(orders.status, "invoiced")));
      if (total === 0) {
        await tx.update(invoices).set({ status: "void" as InvoiceStatus, totalMinor: 0 }).where(eq(invoices.id, id));
        return "void" as const;
      }
      await tx
        .update(invoices)
        .set({ status: "issued" as InvoiceStatus, totalMinor: total, issuedAt: now, dueAt: new Date(now.getTime() + INVOICE_DUE_DAYS * DAY_MS) })
        .where(eq(invoices.id, id));
      return "issued" as const;
    });
    if (result === "void") voided++;
    if (result !== "issued") continue;
    issued++;
    const inv = await getInvoice(id);
    if (!inv) continue;
    const brand = getActiveBrand().config.displayName;
    const link = absoluteUrl(`/org/billing/invoices/${id}`);
    for (const to of await billingRecipients(inv.organizationId, inv.billingEmail)) {
      const emailId = await enqueueEmail(
        {
          to,
          subject: `Invoice ${inv.number} from ${brand}: ${money(inv.total, inv.currency)}`,
          text: [
            `Your ${brand} invoice for ${inv.organizationName} is ready.`,
            "",
            `Invoice: ${inv.number}`,
            `Cases: ${inv.lines.length}`,
            `Total: ${money(inv.total, inv.currency)}`,
            `Due: ${inv.dueAt?.toLocaleDateString("en-KE", { dateStyle: "medium", timeZone: "Africa/Nairobi" })}`,
            "",
            `View and pay it online: ${link}`,
            "To pay by bank transfer instead, use the invoice number as the reference.",
            "",
            `— ${brand}`,
          ].join("\n"),
        },
        { kind: "org_invoice" },
      );
      await sendOutboxEmail(emailId).catch((err) => console.error("[invoices] email failed:", err instanceof Error ? err.message : err));
    }
  }
  return { issued, voided };
}

/** Starts a Paystack payment for an issued invoice; returns the checkout address. */
export async function startInvoicePayment(user: { id: string; email: string }, invoiceId: string, termsVersion: string) {
  const inv = await getInvoice(invoiceId);
  // Any of the person's organisations, not just the one they're working in.
  if (!inv || !(await getMemberships(user.id)).some((m) => m.organizationId === inv.organizationId)) {
    throw new OrgError("Invoice not found.");
  }
  if (inv.status !== "issued") throw new OrgError(inv.status === "paid" ? "This invoice is already paid." : "This invoice can't be paid yet.");
  if (inv.currency !== "KES" && inv.currency !== "USD") throw new OrgError(`Unsupported currency ${inv.currency}`);
  const currency = inv.currency as "KES" | "USD";
  const [org] = await db.select({ brandId: organizations.brandId }).from(organizations).where(eq(organizations.id, inv.organizationId)).limit(1);

  const reference = `${inv.number}-${randomUUID().slice(0, 8)}`;
  const order = await db.transaction(async (tx) => {
    await tx.update(orders).set({ status: "cancelled" }).where(and(eq(orders.settlesInvoiceId, inv.id), eq(orders.status, "pending")));
    const [created] = await tx
      .insert(orders)
      .values({
        brandId: org.brandId,
        caseId: null,
        ownerUserId: user.id,
        organizationId: inv.organizationId,
        status: "pending",
        amountMinor: inv.total,
        currency: inv.currency,
        provider: "paystack",
        reference,
        termsVersion,
        settlesInvoiceId: inv.id,
      })
      .returning({ id: orders.id });
    return created;
  });
  try {
    const checkout = await new PaystackGateway().createCheckout({
      orderId: order.id,
      reference,
      amountMinor: inv.total,
      currency,
      customerEmail: user.email,
      returnUrl: absoluteUrl(`/org/billing/invoices/${inv.id}`),
    });
    return checkout.checkoutUrl;
  } catch (err) {
    await db.update(orders).set({ status: "failed" }).where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    throw err;
  }
}

/** Called by the Paystack webhook, inside its transaction, when an invoice payment succeeds. */
export async function settleInvoiceInTx(tx: Tx, settlesInvoiceId: string) {
  const updated = await tx
    .update(invoices)
    .set({ status: "paid" as InvoiceStatus, paidAt: new Date(), paidMethod: "paystack" })
    .where(and(eq(invoices.id, settlesInvoiceId), eq(invoices.status, "issued")))
    .returning({ organizationId: invoices.organizationId, number: invoices.number });
  if (updated.length) {
    await tx.insert(auditLogs).values({
      action: "org.invoice_paid",
      targetType: "organization",
      targetId: updated[0].organizationId,
      metadata: { invoice: updated[0].number, method: "paystack" },
    });
  }
}

/** Finance records a bank transfer. */
export async function markInvoicePaid(actorUserId: string, invoiceId: string, note: string) {
  const text = note.trim().slice(0, 500);
  if (text.length < 3) throw new OrgError("Add the bank reference or a note.");
  const updated = await db
    .update(invoices)
    .set({ status: "paid" as InvoiceStatus, paidAt: new Date(), paidMethod: "bank_transfer", paidNote: text, markedPaidByUserId: actorUserId })
    .where(and(eq(invoices.id, invoiceId), eq(invoices.status, "issued")))
    .returning({ organizationId: invoices.organizationId, number: invoices.number });
  if (!updated.length) throw new OrgError("Only an issued, unpaid invoice can be marked paid.");
  await db.insert(auditLogs).values({
    actorUserId,
    action: "org.invoice_paid",
    targetType: "organization",
    targetId: updated[0].organizationId,
    metadata: { invoice: updated[0].number, method: "bank_transfer", note: text },
  });
}

/** Staff take a case off a still-open invoice (no charge for it). Issued invoices are adjusted by hand. */
export async function removeFromInvoice(actorUserId: string, orderId: string, reason: string) {
  const text = reason.trim().slice(0, 1000);
  if (text.length < 3) throw new OrgError("Give a reason; it goes in the audit log.");
  const done = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: orders.id, caseId: orders.caseId, invoiceId: orders.invoiceId, status: invoices.status, number: invoices.number, organizationId: invoices.organizationId })
      .from(orders)
      .innerJoin(invoices, eq(orders.invoiceId, invoices.id))
      .where(and(eq(orders.id, orderId), eq(orders.status, "invoiced")))
      .for("update")
      .limit(1);
    if (!row) throw new OrgError("That charge isn't on an invoice.");
    if (row.status !== "open") throw new OrgError("The invoice has been issued; adjust it by hand (credit note) instead.");
    await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, orderId));
    if (row.caseId) {
      await tx.insert(caseEvents).values({ caseId: row.caseId, actorUserId, eventType: "removed_from_invoice", metadata: { invoice: row.number, reason: text } });
    }
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "org.invoice_line_removed",
      targetType: "organization",
      targetId: row.organizationId,
      metadata: { invoice: row.number, caseId: row.caseId, reason: text },
    });
    return row;
  });
  return done;
}

/** For the staff Organisations page: invoices waiting for money. */
export async function listIssuedInvoices(organizationId: string) {
  return db
    .select({ id: invoices.id, number: invoices.number, totalMinor: invoices.totalMinor, currency: invoices.currency, dueAt: invoices.dueAt })
    .from(invoices)
    .where(and(eq(invoices.organizationId, organizationId), eq(invoices.status, "issued")))
    .orderBy(asc(invoices.dueAt));
}
