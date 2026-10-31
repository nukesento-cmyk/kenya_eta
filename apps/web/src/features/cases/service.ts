import { and, desc, eq, inArray, isNotNull, isNull, or, type SQL } from "drizzle-orm";
import {
  brands,
  caseEvents,
  caseTravelers,
  cases,
  documents,
  organizationMembers,
  requirementVersions,
  requirementSets,
  serviceCatalog,
} from "@etahelp/db";
import { db } from "@/lib/db";

/**
 * What the traveler is applying for (the questionnaire), as opposed to the
 * assistance tier they buy (service_catalog). Every tier uses the same
 * Kenya eTA questionnaire for now.
 */
export const KENYA_ETA_REQUIREMENT_SET = "kenya_eta";

/** Statuses in which the traveler may edit answers and documents. */
export const TRAVELER_EDITABLE_STATUSES = [
  "draft",
  "awaiting_customer",
] as const;

export interface CreateCaseInput {
  ownerUserId: string;
  brandId: string;
  /** Assistance tier: a service_catalog.code, e.g. "guided_self_service". */
  serviceCode: string;
  /** eTAhelp Business: the organisation applying, and the traveler it applies for. */
  organizationId?: string;
  traveler?: { fullName: string; email: string };
  /** Answers to start with (bulk import); already validated by the caller. */
  answers?: Record<string, unknown>;
}

/**
 * Who may open a case: the person who owns it, or any member of the
 * organisation it belongs to. Every traveler-side read and write goes
 * through this (getCaseForUser, saveAnswers), so it's the one place to change.
 */
export function caseAccess(userId: string): SQL {
  return or(
    eq(cases.ownerUserId, userId),
    and(
      isNotNull(cases.organizationId),
      inArray(
        cases.organizationId,
        db
          .select({ id: organizationMembers.organizationId })
          .from(organizationMembers)
          .where(eq(organizationMembers.userId, userId)),
      ),
    ),
  )!;
}

export async function getPublishedRequirementVersion(requirementSetCode: string) {
  const [row] = await db
    .select({
      id: requirementVersions.id,
      definition: requirementVersions.definition,
    })
    .from(requirementVersions)
    .innerJoin(
      requirementSets,
      eq(requirementVersions.requirementSetId, requirementSets.id),
    )
    .where(
      and(
        eq(requirementSets.serviceCode, requirementSetCode),
        eq(requirementVersions.status, "published"),
      ),
    )
    .orderBy(desc(requirementVersions.version))
    .limit(1);
  return row ?? null;
}

export async function createCase(input: CreateCaseInput) {
  const [service] = await db
    .select({ id: serviceCatalog.id })
    .from(serviceCatalog)
    .where(eq(serviceCatalog.code, input.serviceCode))
    .limit(1);
  if (!service) throw new Error("Unknown service " + input.serviceCode);

  const version = await getPublishedRequirementVersion(KENYA_ETA_REQUIREMENT_SET);
  if (!version) {
    throw new Error(
      `No published requirement version for ${KENYA_ETA_REQUIREMENT_SET}. Run pnpm db:seed:all.`,
    );
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(cases)
      .values({
        brandId: input.brandId,
        ownerUserId: input.ownerUserId,
        organizationId: input.organizationId ?? null,
        requirementVersionId: version.id,
        serviceCatalogId: service.id,
        status: "draft",
        answers: input.answers ?? {},
      })
      .returning({ id: cases.id });

    if (input.organizationId && input.traveler) {
      await tx.insert(caseTravelers).values({
        caseId: row.id,
        organizationId: input.organizationId,
        fullName: input.traveler.fullName,
        email: input.traveler.email,
      });
    }

    await tx.insert(caseEvents).values({
      caseId: row.id,
      actorUserId: input.ownerUserId,
      eventType: "case_created",
      toStatus: "draft",
      metadata: {
        serviceCode: input.serviceCode,
        ...(input.organizationId ? { organizationId: input.organizationId } : {}),
      },
    });

    return row;
  });
}

/** A person's own cases (not their organisation's: those are on /org). */
export async function listCasesForUser(ownerUserId: string) {
  return db
    .select({
      id: cases.id,
      status: cases.status,
      createdAt: cases.createdAt,
      serviceName: serviceCatalog.name,
    })
    .from(cases)
    .leftJoin(serviceCatalog, eq(cases.serviceCatalogId, serviceCatalog.id))
    .where(and(eq(cases.ownerUserId, ownerUserId), isNull(cases.organizationId), isNull(cases.deletedAt)))
    .orderBy(desc(cases.createdAt));
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string) {
  return UUID_RE.test(value);
}

async function loadCase(where: SQL) {
  const [row] = await db
    .select({
      id: cases.id,
      brandId: cases.brandId,
      ownerUserId: cases.ownerUserId,
      organizationId: cases.organizationId,
      orgAssigneeUserId: cases.orgAssigneeUserId,
      assignedToUserId: cases.assignedToUserId,
      status: cases.status,
      answers: cases.answers,
      createdAt: cases.createdAt,
      updatedAt: cases.updatedAt,
      requirementVersionId: cases.requirementVersionId,
      definition: requirementVersions.definition,
      requirementSetCode: requirementSets.serviceCode,
      // Assistance tier; null only for cases created before tiers were stored.
      serviceCode: serviceCatalog.code,
      serviceName: serviceCatalog.name,
    })
    .from(cases)
    .innerJoin(
      requirementVersions,
      eq(cases.requirementVersionId, requirementVersions.id),
    )
    .innerJoin(
      requirementSets,
      eq(requirementVersions.requirementSetId, requirementSets.id),
    )
    .leftJoin(serviceCatalog, eq(cases.serviceCatalogId, serviceCatalog.id))
    .where(and(where, isNull(cases.deletedAt)))
    .limit(1);
  return row ?? null;
}

/** A case the given person may open (theirs, or their organisation's), or null. */
export async function getCaseForUser(caseId: string, userId: string) {
  // A malformed id would make Postgres throw (500) instead of "not found".
  if (!isUuid(caseId)) return null;
  return loadCase(and(eq(cases.id, caseId), caseAccess(userId))!);
}

/** Any case, for staff. Callers must check staff permissions first. */
export async function getCaseForStaff(caseId: string) {
  if (!isUuid(caseId)) return null;
  return loadCase(eq(cases.id, caseId));
}

export async function getBrandIdBySlug(slug: string) {
  const [row] = await db
    .select({ id: brands.id })
    .from(brands)
    .where(eq(brands.slug, slug))
    .limit(1);
  return row?.id ?? null;
}

export async function listCaseEvents(caseId: string) {
  return db
    .select({
      id: caseEvents.id,
      eventType: caseEvents.eventType,
      toStatus: caseEvents.toStatus,
      createdAt: caseEvents.createdAt,
    })
    .from(caseEvents)
    .where(eq(caseEvents.caseId, caseId))
    .orderBy(desc(caseEvents.createdAt));
}

/** Saves answers only while the traveler is allowed to edit the case. */
export async function saveAnswers(
  caseId: string,
  userId: string,
  answers: Record<string, unknown>,
) {
  const updated = await db
    .update(cases)
    .set({ answers, updatedAt: new Date() })
    .where(
      and(
        eq(cases.id, caseId),
        caseAccess(userId),
        inArray(cases.status, [...TRAVELER_EDITABLE_STATUSES]),
      ),
    )
    .returning({ id: cases.id });
  return updated.length > 0;
}

/**
 * File lookup hook for validateAnswers.
 * Returns true iff each document ID belongs to this case and is in an
 * acceptable status. Called by validateAnswers server-side.
 */
export async function isDocumentAuthorized(
  documentId: string,
  caseId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: documents.id, status: documents.status })
    .from(documents)
    .where(
      and(
        eq(documents.id, documentId),
        eq(documents.caseId, caseId),
        isNull(documents.deletedAt),
        inArray(documents.status, ["uploaded", "under_review", "accepted"]),
      ),
    )
    .limit(1);
  return !!row;
}

export async function listDocumentsForCase(caseId: string) {
  return db
    .select({
      id: documents.id,
      storageKey: documents.storageKey,
      originalName: documents.originalName,
      mimeType: documents.mimeType,
      sizeBytes: documents.sizeBytes,
      status: documents.status,
      createdAt: documents.createdAt,
    })
    .from(documents)
    .where(and(eq(documents.caseId, caseId), isNull(documents.deletedAt)))
    .orderBy(desc(documents.createdAt));
}
