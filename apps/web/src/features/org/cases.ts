import { after } from "next/server";
import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  auditLogs,
  caseEvents,
  caseTravelers,
  cases,
  invoices,
  organizationMembers,
  orders,
  organizations,
  profiles,
  serviceCatalog,
} from "@etahelp/db";
import { validateAnswers } from "@etahelp/validation";
import { db } from "@/lib/db";
import { getActiveBrand } from "@/lib/brand-resolver";
import { absoluteUrl } from "@/lib/site-url";
import {
  answersHash,
  CONSENT_LINK_DAYS,
  consentCovers,
  hashToken,
  looksLikeToken,
  newToken,
  type ConsentStatus,
} from "@/lib/org/consent";
import { parseImport, type ImportProblem } from "@/lib/org/import";
import { orgCaseStage, ORG_STAGES, type OrgStage } from "@/lib/org/stages";
import {
  createCase,
  getBrandIdBySlug,
  getCaseForUser,
  getPublishedRequirementVersion,
  isDocumentAuthorized,
  KENYA_ETA_REQUIREMENT_SET,
} from "@/features/cases/service";
import { enqueueEmail, sendOutboxEmail } from "@/features/notifications/outbox";
import { assertActive, getMembership, OrgError } from "./organizations";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Confirmation emails an organisation can send per day. */
const CONFIRMATIONS_PER_DAY = 300;
/** Minimum wait before re-sending a confirmation for the same case. */
const RESEND_AFTER_MS = 2 * 60 * 1000;

export const ORG_SERVICES: Record<string, string> = {
  guided_self_service: "Guided Self-Service",
  assisted_preparation: "Assisted",
  complex_coordination: "Complex Case",
};

async function requireActiveMember(userId: string) {
  const m = await getMembership(userId);
  if (!m) throw new OrgError("You're not in an organisation.");
  assertActive(m);
  return m;
}

function sendSoon(id: string, kind: string) {
  after(async () => {
    try {
      await sendOutboxEmail(id);
    } catch (err) {
      console.error(`[org] ${kind} email failed:`, err instanceof Error ? err.message : err);
    }
  });
}

async function brandId() {
  const id = await getBrandIdBySlug(getActiveBrand().slug);
  if (!id) throw new Error("The brand isn't in the database. Run pnpm db:seed:all.");
  return id;
}

/** A member starts a case for one traveler. The member who starts it receives the case's emails. */
export async function createOrgCase(
  userId: string,
  input: { travelerName: string; travelerEmail: string; serviceCode: string },
) {
  const m = await requireActiveMember(userId);
  const fullName = input.travelerName.trim().replace(/\s+/g, " ");
  const email = input.travelerEmail.trim().toLowerCase();
  if (fullName.length < 2 || fullName.length > 120) throw new OrgError("Enter the traveler's full name, as on their passport.");
  if (!EMAIL.test(email) || email.length > 254) throw new OrgError("Enter the traveler's email address. They'll confirm their details there.");
  if (!Object.hasOwn(ORG_SERVICES, input.serviceCode)) throw new OrgError("Choose a service.");

  const row = await createCase({
    ownerUserId: userId,
    brandId: await brandId(),
    serviceCode: input.serviceCode,
    organizationId: m.organizationId,
    traveler: { fullName, email },
    answers: { email },
  });
  return row.id;
}

/** Bulk import: good rows become draft cases; the rest are reported. */
export async function importOrgCases(
  userId: string,
  csv: string,
): Promise<{ created: { line: number; caseId: string; travelerName: string }[]; problems: ImportProblem[]; fileError?: string }> {
  const m = await requireActiveMember(userId);
  const version = await getPublishedRequirementVersion(KENYA_ETA_REQUIREMENT_SET);
  if (!version) throw new Error("No published questionnaire. Run pnpm db:seed:all.");
  const parsed = await parseImport(csv, version.definition);
  if (parsed.fileError) return { created: [], problems: [], fileError: parsed.fileError };

  const brand = await brandId();
  const created: { line: number; caseId: string; travelerName: string }[] = [];
  for (const row of parsed.rows) {
    const c = await createCase({
      ownerUserId: userId,
      brandId: brand,
      serviceCode: row.serviceCode,
      organizationId: m.organizationId,
      traveler: { fullName: row.travelerName, email: row.travelerEmail },
      answers: row.answers,
    });
    created.push({ line: row.line, caseId: c.id, travelerName: row.travelerName });
  }
  await db.insert(auditLogs).values({
    actorUserId: userId,
    action: "org.cases_imported",
    targetType: "organization",
    targetId: m.organizationId,
    metadata: { created: created.length, rejected: parsed.problems.length },
  });
  return { created, problems: parsed.problems };
}

export interface OrgCaseRow {
  id: string;
  status: string;
  stage: OrgStage;
  travelerName: string;
  travelerEmail: string;
  serviceName: string | null;
  startedBy: string | null;
  /** The member looking after the case (gets its emails), if any. */
  assignedToId: string | null;
  assignedTo: string | null;
  updatedAt: Date;
  createdAt: Date;
}

const assigneeProfile = alias(profiles, "org_assignee");

/** Every case of the organisation, newest activity first, with its stage. */
export async function listOrgCases(organizationId: string): Promise<OrgCaseRow[]> {
  const rows = await db
    .select({
      id: cases.id,
      status: cases.status,
      answers: cases.answers,
      updatedAt: cases.updatedAt,
      createdAt: cases.createdAt,
      travelerName: caseTravelers.fullName,
      travelerEmail: caseTravelers.email,
      consentStatus: caseTravelers.consentStatus,
      consentAnswersHash: caseTravelers.consentAnswersHash,
      serviceName: serviceCatalog.name,
      startedBy: profiles.email,
      assignedToId: cases.orgAssigneeUserId,
      assignedTo: assigneeProfile.email,
    })
    .from(cases)
    .innerJoin(caseTravelers, eq(caseTravelers.caseId, cases.id))
    .leftJoin(serviceCatalog, eq(cases.serviceCatalogId, serviceCatalog.id))
    .leftJoin(profiles, eq(cases.ownerUserId, profiles.id))
    .leftJoin(assigneeProfile, eq(cases.orgAssigneeUserId, assigneeProfile.id))
    .where(and(eq(cases.organizationId, organizationId), isNull(cases.deletedAt)))
    .orderBy(desc(cases.updatedAt))
    .limit(1000);
  return rows.map(({ answers, consentStatus, consentAnswersHash, ...r }) => ({
    ...r,
    stage: orgCaseStage({
      status: r.status,
      consentStatus,
      consentCurrent: consentCovers({ consentStatus, consentAnswersHash }, answers),
    }),
  }));
}

export function stageCounts(rows: OrgCaseRow[]) {
  const counts = Object.fromEntries(Object.keys(ORG_STAGES).map((k) => [k, 0])) as Record<OrgStage, number>;
  for (const r of rows) counts[r.stage]++;
  return counts;
}

/** The traveler on an organisation's case, for the case page. */
export async function getCaseTraveler(caseId: string) {
  const [row] = await db
    .select({
      fullName: caseTravelers.fullName,
      email: caseTravelers.email,
      consentStatus: caseTravelers.consentStatus,
      consentAnswersHash: caseTravelers.consentAnswersHash,
      consentRequestedAt: caseTravelers.consentRequestedAt,
      consentRespondedAt: caseTravelers.consentRespondedAt,
      consentDeclineReason: caseTravelers.consentDeclineReason,
      consentTokenExpiresAt: caseTravelers.consentTokenExpiresAt,
      uploadRequestedAt: caseTravelers.uploadRequestedAt,
      organizationId: organizations.id,
      organizationName: organizations.name,
      organizationSuspended: sql<boolean>`${organizations.suspendedAt} is not null`,
    })
    .from(caseTravelers)
    .innerJoin(organizations, eq(caseTravelers.organizationId, organizations.id))
    .where(eq(caseTravelers.caseId, caseId))
    .limit(1);
  return row ?? null;
}

export type CaseTraveler = NonNullable<Awaited<ReturnType<typeof getCaseTraveler>>>;

/**
 * Why an organisation's case can't be paid yet, or null if it can (as far as
 * the traveler's confirmation and the organisation's account go).
 */
export function orgPaymentBlock(traveler: CaseTraveler, answers: Record<string, unknown>): string | null {
  if (traveler.organizationSuspended) return "Your organisation's account is paused, so cases can't be paid for. Contact us to restore it.";
  if (consentCovers(traveler, answers)) return null;
  if (traveler.consentStatus === "confirmed") return `The details changed after ${traveler.fullName} confirmed them. Ask them to confirm again.`;
  if (traveler.consentStatus === "pending") return `Waiting for ${traveler.fullName} to confirm their details.`;
  if (traveler.consentStatus === "declined") return `${traveler.fullName} didn't confirm. Check their reason, fix the details and ask again.`;
  return `Before paying, ${traveler.fullName} must confirm their details. Ask them from the case overview.`;
}

/**
 * Emails the traveler a link to check the details and confirm. Needs complete
 * answers, so they confirm exactly what will be submitted.
 */
export async function requestTravelerConfirmation(userId: string, caseId: string) {
  const row = await getCaseForUser(caseId, userId);
  if (!row || !row.organizationId) throw new OrgError("Case not found.");
  const m = await requireActiveMember(userId);
  if (m.organizationId !== row.organizationId) throw new OrgError("Case not found.");
  if (row.status !== "draft") throw new OrgError("The traveler can only be asked to confirm before payment.");
  const traveler = await getCaseTraveler(caseId);
  if (!traveler) throw new OrgError("This case has no traveler.");
  if (consentCovers(traveler, row.answers)) throw new OrgError(`${traveler.fullName} has already confirmed these details.`);

  const check = await validateAnswers(row.definition, row.answers, {
    caseId,
    fileLookup: { isAuthorizedForCase: isDocumentAuthorized },
  });
  if (!check.valid) throw new OrgError("Complete every section first, so the traveler confirms the full application.");

  if (
    traveler.consentStatus === "pending" &&
    traveler.consentRequestedAt &&
    Date.now() - traveler.consentRequestedAt.getTime() < RESEND_AFTER_MS
  ) {
    throw new OrgError("We've just sent the link. Wait a couple of minutes before sending it again.");
  }
  const [{ sent }] = await db
    .select({ sent: sql<number>`count(*)::int` })
    .from(caseTravelers)
    .where(and(eq(caseTravelers.organizationId, m.organizationId), gt(caseTravelers.consentRequestedAt, new Date(Date.now() - DAY_MS))));
  if (sent >= CONFIRMATIONS_PER_DAY) throw new OrgError("You've sent the most confirmation requests allowed today. Try again tomorrow.");

  const { token, hash } = newToken();
  const expires = new Date(Date.now() + CONSENT_LINK_DAYS * DAY_MS);
  await db.transaction(async (tx) => {
    await tx
      .update(caseTravelers)
      .set({
        consentStatus: "pending",
        consentTokenHash: hash,
        consentTokenExpiresAt: expires,
        consentRequestedAt: new Date(),
        consentRequestedByUserId: userId,
        consentRespondedAt: null,
        consentAnswersHash: null,
        consentDeclineReason: null,
      })
      .where(eq(caseTravelers.caseId, caseId));
    await tx.insert(caseEvents).values({
      caseId,
      actorUserId: userId,
      eventType: "traveler_confirmation_requested",
      metadata: { travelerEmail: traveler.email },
    });
  });

  const brand = getActiveBrand().config.displayName;
  const link = absoluteUrl(`/confirm/${token}`);
  const id = await enqueueEmail(
    {
      to: traveler.email,
      subject: `${m.name} asks you to confirm your Kenya eTA details`,
      text: [
        `Hello ${traveler.fullName},`,
        "",
        `${m.name} is preparing a Kenya eTA application for you with ${brand}, a private assistance service (not the Government of Kenya).`,
        "",
        `Please check your details and confirm, or tell them what's wrong: ${link}`,
        "",
        `Nothing is paid for or submitted until you confirm. The link works for ${CONSENT_LINK_DAYS} days.`,
        `If you don't know ${m.name}, don't confirm; choose "This isn't right" and tell us.`,
        "",
        `— ${brand}`,
      ].join("\n"),
    },
    { kind: "traveler_confirmation", caseId },
  );
  sendSoon(id, "traveler_confirmation");
}

/** The confirmation page's view of a case, from the link's token. */
export async function getConfirmationByToken(token: string) {
  if (!looksLikeToken(token)) return null;
  const [row] = await db
    .select({
      caseId: caseTravelers.caseId,
      fullName: caseTravelers.fullName,
      email: caseTravelers.email,
      consentStatus: caseTravelers.consentStatus,
      consentTokenExpiresAt: caseTravelers.consentTokenExpiresAt,
      organizationName: organizations.name,
      requestedBy: profiles.fullName,
      requestedByEmail: profiles.email,
    })
    .from(caseTravelers)
    .innerJoin(organizations, eq(caseTravelers.organizationId, organizations.id))
    .leftJoin(profiles, eq(caseTravelers.consentRequestedByUserId, profiles.id))
    .where(eq(caseTravelers.consentTokenHash, hashToken(token)))
    .limit(1);
  if (!row) return null;
  const expired = !row.consentTokenExpiresAt || row.consentTokenExpiresAt.getTime() < Date.now();
  return { ...row, expired };
}

/**
 * The traveler confirms (tying the confirmation to the current answers) or
 * says something's wrong. Either way the person who asked is emailed.
 */
export async function respondToConfirmation(token: string, decision: "confirm" | "decline", reason = "") {
  const view = await getConfirmationByToken(token);
  if (!view) throw new OrgError("This link isn't valid. Ask for a new one.");
  if (view.expired) throw new OrgError("This link has expired. Ask the organisation to send a new one.");
  if (view.consentStatus !== "pending") throw new OrgError("You've already answered this request.");
  const [c] = await db
    .select({ status: cases.status, answers: cases.answers, ownerUserId: cases.ownerUserId })
    .from(cases)
    .where(and(eq(cases.id, view.caseId), isNull(cases.deletedAt)))
    .limit(1);
  if (!c || c.status !== "draft") throw new OrgError("This application can no longer be confirmed.");

  const note = reason.trim().slice(0, 2000);
  if (decision === "decline" && note.length < 3) throw new OrgError("Tell them what's wrong, so they can fix it.");
  const confirmed = decision === "confirm";
  const updated = await db
    .update(caseTravelers)
    .set({
      consentStatus: confirmed ? "confirmed" : "declined",
      consentRespondedAt: new Date(),
      consentAnswersHash: confirmed ? answersHash(c.answers) : null,
      consentDeclineReason: confirmed ? null : note,
    })
    .where(and(eq(caseTravelers.caseId, view.caseId), eq(caseTravelers.consentStatus, "pending")))
    .returning({ caseId: caseTravelers.caseId });
  if (!updated.length) throw new OrgError("You've already answered this request.");
  await db.insert(caseEvents).values({
    caseId: view.caseId,
    actorUserId: null,
    eventType: confirmed ? "traveler_confirmed" : "traveler_declined",
    metadata: confirmed ? {} : { reason: note },
  });

  // Tell whoever asked (or the case's owner).
  const to = view.requestedByEmail ?? (await db.select({ email: profiles.email }).from(profiles).where(eq(profiles.id, c.ownerUserId)).limit(1))[0]?.email;
  if (to) {
    const brand = getActiveBrand().config.displayName;
    const ref = view.caseId.slice(0, 8);
    const link = absoluteUrl(`/cases/${view.caseId}`);
    const id = await enqueueEmail(
      {
        to,
        subject: confirmed ? `${view.fullName} confirmed their details (case ${ref})` : `${view.fullName} says something isn't right (case ${ref})`,
        text: confirmed
          ? `${view.fullName} confirmed the details on case ${ref}. You can now pay for the case: ${link}\n\n— ${brand}`
          : `${view.fullName} didn't confirm the details on case ${ref}. Their message:\n\n${note}\n\nFix the details and ask them again: ${link}\n\n— ${brand}`,
      },
      { kind: confirmed ? "traveler_confirmed" : "traveler_declined", caseId: view.caseId },
    );
    sendSoon(id, "traveler_response");
  }
}

/** The organisation's payments: every paid (or refunded) order for its cases. */
export async function listOrgOrders(organizationId: string) {
  return db
    .select({
      id: orders.id,
      caseId: orders.caseId,
      status: orders.status,
      amountMinor: orders.amountMinor,
      currency: orders.currency,
      reference: orders.reference,
      createdAt: orders.createdAt,
      paidBy: profiles.email,
      travelerName: caseTravelers.fullName,
    })
    .from(orders)
    .leftJoin(profiles, eq(orders.ownerUserId, profiles.id))
    .leftJoin(caseTravelers, eq(caseTravelers.caseId, orders.caseId))
    .where(and(eq(orders.organizationId, organizationId), sql`${orders.status} in ('paid', 'refunded')`))
    .orderBy(desc(orders.createdAt))
    .limit(500);
}

export type { ConsentStatus };

/**
 * Who in the organisation looks after a case: they get its emails (instead of
 * whoever started it). Any member can assign any member; null clears it.
 */
export async function setOrgCaseAssignee(userId: string, caseId: string, assigneeUserId: string | null) {
  const row = await getCaseForUser(caseId, userId);
  if (!row || !row.organizationId) throw new OrgError("Case not found.");
  const m = await getMembership(userId);
  if (!m || m.organizationId !== row.organizationId) throw new OrgError("Case not found.");
  let assigneeEmail: string | null = null;
  if (assigneeUserId) {
    const [member] = await db
      .select({ email: profiles.email })
      .from(organizationMembers)
      .innerJoin(profiles, eq(organizationMembers.userId, profiles.id))
      .where(and(eq(organizationMembers.organizationId, row.organizationId), eq(organizationMembers.userId, assigneeUserId)))
      .limit(1);
    if (!member) throw new OrgError("Choose someone in your organisation.");
    assigneeEmail = member.email;
  }
  await db.transaction(async (tx) => {
    await tx.update(cases).set({ orgAssigneeUserId: assigneeUserId }).where(eq(cases.id, caseId));
    await tx.insert(caseEvents).values({
      caseId,
      actorUserId: userId,
      eventType: assigneeUserId ? "org_assigned" : "org_unassigned",
      metadata: assigneeEmail ? { assignee: assigneeEmail } : {},
    });
  });
}

/** Payment per case for the export: the order that paid for it (or put it on an invoice), with its invoice. */
export async function orgCaseCharges(organizationId: string) {
  const rows = await db
    .select({
      caseId: orders.caseId,
      status: orders.status,
      amountMinor: orders.amountMinor,
      currency: orders.currency,
      invoice: invoices.number,
    })
    .from(orders)
    .leftJoin(invoices, eq(orders.invoiceId, invoices.id))
    .where(and(eq(orders.organizationId, organizationId), inArray(orders.status, ["paid", "invoiced", "refunded"])));
  return new Map(rows.filter((r) => r.caseId).map((r) => [r.caseId!, r]));
}
