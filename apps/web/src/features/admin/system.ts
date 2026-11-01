import { and, count, eq, gt, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import {
  emailOutbox,
  orders,
  payments,
  priceVersions,
  refunds,
  requirementSets,
  requirementVersions,
  serviceCatalog,
  staffMembers,
} from "@etahelp/db";
import { db } from "@/lib/db";
import { getActiveBrand } from "@/lib/brand-resolver";
import { LEGAL_STATUS } from "@/lib/legal";
import { checkConfig, type Check } from "@/lib/config-checks";
import { getBrandIdBySlug, KENYA_ETA_REQUIREMENT_SET } from "@/features/cases/service";

const TIERS = ["guided_self_service", "assisted_preparation", "complex_coordination"];

/** Is the database answering? Used by /api/health too. */
export async function databaseIsUp() {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch (err) {
    // Logged (never returned) so hosting logs show why: e.g. 28P01 = wrong
    // password, ENOTFOUND = wrong host, ETIMEDOUT/CONNECT_TIMEOUT = network.
    // Connection strings are stripped from the message.
    const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
    const clean = (m?: string) => (m ?? "").replace(/postgres(ql)?:\/\/\S+/gi, "<database url>").slice(0, 200);
    console.error("[health] database check failed:", e.cause?.code ?? e.code ?? "unknown", clean(e.cause?.message ?? e.message));
    return false;
  }
}

/** Configuration plus live operational checks, for the System status page. */
export async function runSystemChecks(): Promise<{ config: Check[]; operations: Check[] }> {
  const config = checkConfig(process.env, { legalStatus: LEGAL_STATUS });
  const operations: Check[] = [];
  const add = (id: string, label: string, status: Check["status"], detail: string) =>
    operations.push({ id, label, status, detail });

  if (!(await databaseIsUp())) {
    add("database", "Database", "fail", "The database isn't answering. Nothing else can be checked.");
    return { config, operations };
  }
  add("database", "Database", "ok", "Connected.");

  const now = new Date();
  const brandId = await getBrandIdBySlug(getActiveBrand().slug);

  const [questionnaire, priced, [admins], [stuck], [failedEmails], [refundTrouble], duplicates] = await Promise.all([
    db
      .select({ id: requirementVersions.id })
      .from(requirementVersions)
      .innerJoin(requirementSets, eq(requirementVersions.requirementSetId, requirementSets.id))
      .where(and(eq(requirementSets.serviceCode, KENYA_ETA_REQUIREMENT_SET), eq(requirementVersions.status, "published")))
      .limit(1),
    brandId
      ? db
          .selectDistinct({ code: serviceCatalog.code })
          .from(priceVersions)
          .innerJoin(serviceCatalog, eq(priceVersions.serviceCatalogId, serviceCatalog.id))
          .where(
            and(
              eq(priceVersions.brandId, brandId),
              lte(priceVersions.effectiveFrom, now),
              or(isNull(priceVersions.effectiveUntil), gt(priceVersions.effectiveUntil, now)),
            ),
          )
      : Promise.resolve([]),
    db.select({ n: count() }).from(staffMembers).where(eq(staffMembers.role, "admin")),
    db
      .select({ n: count() })
      .from(emailOutbox)
      .where(and(inArray(emailOutbox.status, ["pending", "sending"]), lt(emailOutbox.createdAt, new Date(now.getTime() - 30 * 60_000)))),
    db.select({ n: count() }).from(emailOutbox).where(eq(emailOutbox.status, "failed")),
    db.select({ n: count() }).from(refunds).where(inArray(refunds.status, ["needs_attention", "failed"])),
    db
      .selectDistinct({ id: orders.id })
      .from(orders)
      .innerJoin(payments, and(eq(payments.orderId, orders.id), eq(payments.status, "successful")))
      .leftJoin(refunds, and(eq(refunds.orderId, orders.id), inArray(refunds.status, ["pending", "processing", "processed"])))
      .where(and(eq(orders.status, "cancelled"), isNull(refunds.id))),
  ]);

  add("questionnaire", "Questionnaire", questionnaire.length ? "ok" : "fail",
    questionnaire.length ? "A published Kenya eTA questionnaire exists." : "No published questionnaire: nobody can create a case. Run the requirements seed.");

  const missing = TIERS.filter((t) => !priced.some((p) => p.code === t));
  add("prices", "Prices", !brandId ? "fail" : missing.length ? "fail" : "ok",
    !brandId ? "The brand isn't in the database. Run the seed."
      : missing.length ? `No current price for: ${missing.join(", ")}. Travelers can't pay for those.`
      : "Every service has a current price.");

  add("admins", "Admins", Number(admins.n) > 0 ? "ok" : "fail",
    Number(admins.n) > 0 ? `${admins.n} admin(s).` : "No admins: nobody can manage staff.");

  add("email-queue", "Email queue", Number(stuck.n) ? "warn" : "ok",
    Number(stuck.n)
      ? `${stuck.n} email(s) waiting over 30 minutes. Is the send-emails job running?`
      : "Nothing stuck.");
  add("email-failed", "Failed emails", Number(failedEmails.n) ? "warn" : "ok",
    Number(failedEmails.n)
      ? `${failedEmails.n} email(s) gave up after every retry. Check the email provider.`
      : "None.");

  add("refunds", "Refunds", Number(refundTrouble.n) ? "warn" : "ok",
    Number(refundTrouble.n)
      ? `${refundTrouble.n} refund(s) failed or need attention in Paystack.`
      : "None need attention.");
  add("duplicates", "Duplicate payments", duplicates.length ? "warn" : "ok",
    duplicates.length
      ? `${duplicates.length} duplicate payment(s) not yet refunded. Open the case from Payments → Not completed.`
      : "None waiting for a refund.");

  return { config, operations };
}
