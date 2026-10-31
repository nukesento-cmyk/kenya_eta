import { and, asc, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import {
  caseEvents,
  caseMessages,
  cases,
  documents,
  emailOutbox,
  orders,
  profiles,
  refunds,
  serviceCatalog,
} from "@etahelp/db";
import { db } from "@/lib/db";
import { getActiveBrand } from "@/lib/brand-resolver";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getEmailSettings } from "@/features/settings/emails";

const LINK_SECONDS = 15 * 60;

/**
 * Everything eTAhelp holds about one traveler, in a portable format
 * (Data Protection Act ss.26 and 38). Staff-only internal notes are excluded:
 * they're our working notes, not data the traveler provided.
 */
export async function buildAccountExport(userId: string) {
  const [profile] = await db
    .select({
      email: profiles.email,
      fullName: profiles.fullName,
      createdAt: profiles.createdAt,
      termsVersion: profiles.termsVersion,
      termsAcceptedAt: profiles.termsAcceptedAt,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  const caseRows = await db
    .select({
      id: cases.id,
      status: cases.status,
      service: serviceCatalog.name,
      answers: cases.answers,
      createdAt: cases.createdAt,
      updatedAt: cases.updatedAt,
    })
    .from(cases)
    .leftJoin(serviceCatalog, eq(cases.serviceCatalogId, serviceCatalog.id))
    // An organisation's cases hold its travelers' details, not the member's:
    // they aren't part of the member's own data.
    .where(and(eq(cases.ownerUserId, userId), isNull(cases.organizationId)))
    .orderBy(desc(cases.createdAt));
  const caseIds = caseRows.map((c) => c.id);

  // inArray() needs at least one id, so skip these queries for no cases.
  const hasCases = caseIds.length > 0;
  const [events, messages, docs, orderRows] = await Promise.all([
    hasCases
      ? db
          .select({ caseId: caseEvents.caseId, event: caseEvents.eventType, toStatus: caseEvents.toStatus, at: caseEvents.createdAt })
          .from(caseEvents)
          .where(inArray(caseEvents.caseId, caseIds))
          .orderBy(asc(caseEvents.createdAt))
      : Promise.resolve([]),
    hasCases
      ? db
          .select({ caseId: caseMessages.caseId, from: caseMessages.authorRole, kind: caseMessages.kind, body: caseMessages.body, at: caseMessages.createdAt })
          .from(caseMessages)
          .where(and(inArray(caseMessages.caseId, caseIds), ne(caseMessages.kind, "internal_note")))
          .orderBy(asc(caseMessages.createdAt))
      : Promise.resolve([]),
    hasCases
      ? db
          .select({ id: documents.id, caseId: documents.caseId, name: documents.originalName, type: documents.mimeType, sizeBytes: documents.sizeBytes, status: documents.status, uploadedAt: documents.createdAt, deletedAt: documents.deletedAt, storageKey: documents.storageKey })
          .from(documents)
          .where(inArray(documents.caseId, caseIds))
      : Promise.resolve([]),
    db
      .select({ id: orders.id, caseId: orders.caseId, reference: orders.reference, amountMinor: orders.amountMinor, currency: orders.currency, status: orders.status, termsVersion: orders.termsVersion, createdAt: orders.createdAt })
      .from(orders)
      .where(eq(orders.ownerUserId, userId)),
  ]);

  const refundRows = orderRows.length
    ? await db
        .select({ orderId: refunds.orderId, status: refunds.status, amountMinor: refunds.amountMinor, currency: refunds.currency, createdAt: refunds.createdAt })
        .from(refunds)
        .where(inArray(refunds.orderId, orderRows.map((o) => o.id)))
    : [];

  // Short-lived download links, made with the traveler's own session so the
  // storage policy (owners only) applies.
  const live = docs.filter((d) => !d.deletedAt);
  const links: Record<string, string> = {};
  if (live.length > 0) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.storage
      .from("documents")
      .createSignedUrls(live.map((d) => d.storageKey), LINK_SECONDS);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) links[item.path] = item.signedUrl;
    }
  }

  const emails = profile?.email
    ? await db
        .select({
          subject: emailOutbox.subject,
          status: emailOutbox.status,
          createdAt: emailOutbox.createdAt,
          sentAt: emailOutbox.sentAt,
        })
        .from(emailOutbox)
        .where(eq(emailOutbox.toAddress, profile.email))
        .orderBy(desc(emailOutbox.createdAt))
    : [];

  const { config } = getActiveBrand();
  return {
    exportedAt: new Date().toISOString(),
    dataController: { name: config.legalEntity, contact: (await getEmailSettings()).privacy_email },
    note: `Document download links expire ${LINK_SECONDS / 60} minutes after export. Staff internal notes are not included.`,
    profile,
    cases: caseRows.map((c) => ({
      ...c,
      timeline: events.filter((e) => e.caseId === c.id).map(({ caseId: _, ...e }) => e),
      messages: messages.filter((m) => m.caseId === c.id).map(({ caseId: _, ...m }) => m),
      documents: docs
        .filter((d) => d.caseId === c.id)
        .map(({ caseId: _, storageKey, ...d }) => ({ ...d, downloadUrl: links[storageKey] ?? null })),
    })),
    payments: orderRows.map((o) => ({
      ...o,
      refunds: refundRows.filter((r) => r.orderId === o.id).map(({ orderId: _, ...r }) => r),
    })),
    emails,
  };
}
