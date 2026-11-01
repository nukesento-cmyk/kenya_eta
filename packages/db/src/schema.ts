import {
    type AnyPgColumn,
    pgEnum,
    pgTable,
    uuid,
    text,
    integer,
    boolean,
    jsonb,
    timestamp,
    uniqueIndex,
    index,
    check,
    date,
  } from "drizzle-orm/pg-core";
  import { sql } from "drizzle-orm";
  import type { RequirementDefinition, BrandConfig } from "@etahelp/validation";
  
  // ─── Enums ───────────────────────────────────────────────────────
  
  export const brandStatusEnum = pgEnum("brand_status", [
    "active",
    "testing",
    "retired",
  ]);
  
  export const requirementStatusEnum = pgEnum("requirement_status", [
    "draft",
    "published",
    "retired",
  ]);
  
  export const caseStatusEnum = pgEnum("case_status", [
    "draft",
    "awaiting_payment",
    "in_progress",
    "awaiting_customer",
    "under_review",
    "ready_for_handoff",
    "handed_off",
    "completed",
    "cancelled",
  ]);
  
  export const documentStatusEnum = pgEnum("document_status", [
    "uploaded",
    "under_review",
    "accepted",
    "replacement_requested",
    "quarantined",
    "deleted",
  ]);
  
  export const organizationRoleEnum = pgEnum("organization_role", [
    "owner",
    "member",
  ]);
  
  export const planTierEnum = pgEnum("plan_tier", [
    "starter",
    "essential",
    "growth",
    "enterprise",
  ]);
  
  export const orderStatusEnum = pgEnum("order_status", [
    "pending",
    "paid",
    "failed",
    "refunded",
    "cancelled",
    // eTAhelp Business: charged to the organisation's monthly invoice instead of paid up front.
    "invoiced",
  ]);
  
  export const paymentProviderEnum = pgEnum("payment_provider", [
    "paystack",
    "flutterwave",
    "stripe",
  ]);
  
  export const paymentStatusEnum = pgEnum("payment_status", [
    "pending",
    "successful",
    "failed",
    "refunded",
  ]);
  
  export const refundStatusEnum = pgEnum("refund_status", [
    "pending",
    "processing",
    "needs_attention",
    "processed",
    "failed",
  ]);

  export const staffRoleEnum = pgEnum("staff_role", [
    "admin",
    "reviewer",
    "support",
    "finance",
    "writer", // blog only: previews draft posts (writing happens in the repo)
  ]);

  export const messageAuthorEnum = pgEnum("message_author", [
    "traveler",
    "staff",
    "system",
  ]);

  export const messageKindEnum = pgEnum("message_kind", [
    "message",
    "correction_request",
    "internal_note",
  ]);

  // ─── Brands ──────────────────────────────────────────────────────
  
  export const brands = pgTable(
    "brands",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      slug: text("slug").notNull(),
      name: text("name").notNull(),
      status: brandStatusEnum("status").default("testing").notNull(),
      config: jsonb("config").$type<BrandConfig>().notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("brands_slug_uidx").on(t.slug),
      index("brands_status_idx").on(t.status),
      check(
        "brands_slug_format",
        sql`${t.slug} ~ '^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$'`,
      ),
    ],
  ).enableRLS();
  
  export const brandDomains = pgTable(
    "brand_domains",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      brandId: uuid("brand_id")
        .notNull()
        .references(() => brands.id, { onDelete: "cascade" }),
      domain: text("domain").notNull(),
      isPrimary: boolean("is_primary").default(false).notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("brand_domains_domain_uidx").on(t.domain),
      index("brand_domains_brand_idx").on(t.brandId),
    ],
  ).enableRLS();
  
  // ─── Identity ────────────────────────────────────────────────────
  
  export const profiles = pgTable(
    "profiles",
    {
      id: uuid("id").primaryKey(),
      email: text("email").notNull(),
      fullName: text("full_name"),
      referredByPartnerId: uuid("referred_by_partner_id"),
      // Which version of the Terms + Privacy Notice was accepted at sign-up.
      termsVersion: text("terms_version"),
      termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [uniqueIndex("profiles_email_uidx").on(t.email)],
  ).enableRLS();
  
  export const organizations = pgTable(
    "organizations",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      brandId: uuid("brand_id")
        .notNull()
        .references(() => brands.id, { onDelete: "restrict" }),
      name: text("name").notNull(),
      slug: text("slug").notNull(),
      planTier: planTierEnum("plan_tier").default("starter").notNull(),
      // What kind of organisation it says it is (travel agency, company…); free text from a fixed list.
      kind: text("kind"),
      createdByUserId: uuid("created_by_user_id").references(() => profiles.id, {
        onDelete: "set null",
      }),
      // Set by eTAhelp staff: members keep read access but can't start or pay for cases.
      suspendedAt: timestamp("suspended_at", { withTimezone: true }),
      // Monthly invoicing, turned on by staff for trusted organisations, up to a credit limit.
      invoiceBilling: boolean("invoice_billing").default(false).notNull(),
      creditLimitMinor: integer("credit_limit_minor"),
      // Where invoices go (default: the organisation's owners).
      billingEmail: text("billing_email"),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("organizations_brand_slug_uidx").on(t.brandId, t.slug),
      check(
        "organizations_slug_format",
        sql`${t.slug} ~ '^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$'`,
      ),
    ],
  ).enableRLS();
  
  export const organizationMembers = pgTable(
    "organization_members",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      organizationId: uuid("organization_id")
        .notNull()
        .references(() => organizations.id, { onDelete: "cascade" }),
      userId: uuid("user_id")
        .notNull()
        .references(() => profiles.id, { onDelete: "cascade" }),
      role: organizationRoleEnum("role").default("member").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("org_members_org_user_uidx").on(t.organizationId, t.userId),
      // A person can be in several organisations; they switch between them on /org.
      index("org_members_user_idx").on(t.userId),
    ],
  ).enableRLS();
  
  // Invitations to join an organisation. Only a hash of the emailed token is stored.
  export const organizationInvites = pgTable(
    "organization_invites",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      organizationId: uuid("organization_id")
        .notNull()
        .references(() => organizations.id, { onDelete: "cascade" }),
      email: text("email").notNull(),
      role: organizationRoleEnum("role").default("member").notNull(),
      tokenHash: text("token_hash").notNull(),
      invitedByUserId: uuid("invited_by_user_id").references(() => profiles.id, {
        onDelete: "set null",
      }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
      acceptedAt: timestamp("accepted_at", { withTimezone: true }),
      revokedAt: timestamp("revoked_at", { withTimezone: true }),
    },
    (t) => [
      uniqueIndex("org_invites_token_hash_uidx").on(t.tokenHash),
      index("org_invites_org_idx").on(t.organizationId),
    ],
  ).enableRLS();

  // ─── Requirements ────────────────────────────────────────────────
  
  export const requirementSets = pgTable(
    "requirement_sets",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      serviceCode: text("service_code").notNull(),
      countryCode: text("country_code").notNull(),
      name: text("name").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("requirement_sets_service_country_uidx").on(
        t.serviceCode,
        t.countryCode,
      ),
    ],
  ).enableRLS();
  
  export const requirementVersions = pgTable(
    "requirement_versions",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      requirementSetId: uuid("requirement_set_id")
        .notNull()
        .references(() => requirementSets.id, { onDelete: "restrict" }),
      version: integer("version").notNull(),
      status: requirementStatusEnum("status").default("draft").notNull(),
      definition: jsonb("definition").$type<RequirementDefinition>().notNull(),
      sourceUrl: text("source_url"),
      sourceReviewedAt: timestamp("source_reviewed_at", { withTimezone: true }),
      publishedAt: timestamp("published_at", { withTimezone: true }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("requirement_versions_set_version_uidx").on(
        t.requirementSetId,
        t.version,
      ),
      index("requirement_versions_status_idx").on(t.status),
      check("requirement_versions_positive_version", sql`${t.version} > 0`),
    ],
  ).enableRLS();
  
  // ─── Cases ───────────────────────────────────────────────────────
  
  export const cases = pgTable(
    "cases",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      brandId: uuid("brand_id")
        .notNull()
        .references(() => brands.id, { onDelete: "restrict" }),
      ownerUserId: uuid("owner_user_id")
        .notNull()
        .references(() => profiles.id, { onDelete: "restrict" }),
      organizationId: uuid("organization_id").references(
        () => organizations.id,
        { onDelete: "set null" },
      ),
      requirementVersionId: uuid("requirement_version_id")
        .notNull()
        .references(() => requirementVersions.id, { onDelete: "restrict" }),
      // The assistance tier the traveler bought (drives price). Nullable only
      // so the column can be added to existing rows; new cases always set it.
      serviceCatalogId: uuid("service_catalog_id").references(
        () => serviceCatalog.id,
        { onDelete: "restrict" },
      ),
      // Staff member currently responsible for the case.
      assignedToUserId: uuid("assigned_to_user_id").references(
        () => profiles.id,
        { onDelete: "set null" },
      ),
      // eTAhelp Business: the organisation member looking after the case (gets its emails).
      orgAssigneeUserId: uuid("org_assignee_user_id").references(
        () => profiles.id,
        { onDelete: "set null" },
      ),
      status: caseStatusEnum("status").default("draft").notNull(),
      answers: jsonb("answers")
        .$type<Record<string, unknown>>()
        .default({})
        .notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      deletedAt: timestamp("deleted_at", { withTimezone: true }),
    },
    (t) => [
      index("cases_brand_created_idx").on(t.brandId, t.createdAt),
      index("cases_owner_created_idx").on(t.ownerUserId, t.createdAt),
      index("cases_organization_status_idx").on(t.organizationId, t.status),
      index("cases_requirement_version_idx").on(t.requirementVersionId),
      index("cases_status_updated_idx").on(t.status, t.updatedAt),
      index("cases_assigned_status_idx").on(t.assignedToUserId, t.status),
    ],
  ).enableRLS();

  // The traveler an organisation applies for, and their confirmation.
  // An organisation's case can't be paid for until the traveler has checked
  // the details and confirmed (consent under the Data Protection Act), and a
  // confirmation only counts for the answers it was given on (answers hash).
  export const TRAVELER_CONSENT_STATUSES = ["not_requested", "pending", "confirmed", "declined"] as const;
  export type TravelerConsentStatus = (typeof TRAVELER_CONSENT_STATUSES)[number];

  export const caseTravelers = pgTable(
    "case_travelers",
    {
      caseId: uuid("case_id")
        .primaryKey()
        .references(() => cases.id, { onDelete: "cascade" }),
      organizationId: uuid("organization_id")
        .notNull()
        .references(() => organizations.id, { onDelete: "cascade" }),
      fullName: text("full_name").notNull(),
      email: text("email").notNull(),
      consentStatus: text("consent_status")
        .$type<TravelerConsentStatus>()
        .default("not_requested")
        .notNull(),
      consentTokenHash: text("consent_token_hash"),
      consentTokenExpiresAt: timestamp("consent_token_expires_at", { withTimezone: true }),
      consentRequestedAt: timestamp("consent_requested_at", { withTimezone: true }),
      consentRequestedByUserId: uuid("consent_requested_by_user_id").references(() => profiles.id, {
        onDelete: "set null",
      }),
      consentRespondedAt: timestamp("consent_responded_at", { withTimezone: true }),
      // Hash of the answers the traveler confirmed; any later change needs a new confirmation.
      consentAnswersHash: text("consent_answers_hash"),
      consentDeclineReason: text("consent_decline_reason"),
      // A separate link for the traveler to upload their own documents
      // (passport page, photo…) while the organisation prepares the case.
      uploadTokenHash: text("upload_token_hash"),
      uploadTokenExpiresAt: timestamp("upload_token_expires_at", { withTimezone: true }),
      uploadRequestedAt: timestamp("upload_requested_at", { withTimezone: true }),
      uploadRequestedByUserId: uuid("upload_requested_by_user_id").references(() => profiles.id, {
        onDelete: "set null",
      }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("case_travelers_token_hash_uidx").on(t.consentTokenHash),
      uniqueIndex("case_travelers_upload_token_hash_uidx").on(t.uploadTokenHash),
      index("case_travelers_org_idx").on(t.organizationId),
      check(
        "case_travelers_consent_status",
        sql`${t.consentStatus} in ('not_requested', 'pending', 'confirmed', 'declined')`,
      ),
    ],
  ).enableRLS();

  export const caseMessages = pgTable(
    "case_messages",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      caseId: uuid("case_id")
        .notNull()
        .references(() => cases.id, { onDelete: "restrict" }),
      authorUserId: uuid("author_user_id").references(() => profiles.id, {
        onDelete: "set null",
      }),
      authorRole: messageAuthorEnum("author_role").notNull(),
      // internal_note is staff-only and never shown to the traveler.
      kind: messageKindEnum("kind").default("message").notNull(),
      body: text("body").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      index("case_messages_case_created_idx").on(t.caseId, t.createdAt),
      check(
        "case_messages_body_length",
        sql`char_length(${t.body}) between 1 and 5000`,
      ),
    ],
  ).enableRLS();
  
  export const caseEvents = pgTable(
    "case_events",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      caseId: uuid("case_id")
        .notNull()
        .references(() => cases.id, { onDelete: "restrict" }),
      actorUserId: uuid("actor_user_id").references(() => profiles.id, {
        onDelete: "set null",
      }),
      eventType: text("event_type").notNull(),
      fromStatus: caseStatusEnum("from_status"),
      toStatus: caseStatusEnum("to_status"),
      metadata: jsonb("metadata")
        .$type<Record<string, unknown>>()
        .default({})
        .notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [index("case_events_case_created_idx").on(t.caseId, t.createdAt)],
  ).enableRLS();
  
  // ─── Documents ───────────────────────────────────────────────────
  
  export const documents = pgTable(
    "documents",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      caseId: uuid("case_id")
        .notNull()
        .references(() => cases.id, { onDelete: "restrict" }),
      storageKey: text("storage_key").notNull(),
      originalName: text("original_name").notNull(),
      mimeType: text("mime_type").notNull(),
      sizeBytes: integer("size_bytes").notNull(),
      checksumSha256: text("checksum_sha256"),
      status: documentStatusEnum("status").default("uploaded").notNull(),
      uploadedByUserId: uuid("uploaded_by_user_id")
        .notNull()
        .references(() => profiles.id, { onDelete: "restrict" }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      deletedAt: timestamp("deleted_at", { withTimezone: true }),
    },
    (t) => [
      uniqueIndex("documents_storage_key_uidx").on(t.storageKey),
      index("documents_case_status_idx").on(t.caseId, t.status),
      check("documents_positive_size", sql`${t.sizeBytes} > 0`),
    ],
  ).enableRLS();
  
  // ─── Commercial ──────────────────────────────────────────────────
  
  export const serviceCatalog = pgTable(
    "service_catalog",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      code: text("code").notNull(),
      name: text("name").notNull(),
      description: text("description"),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [uniqueIndex("service_catalog_code_uidx").on(t.code)],
  ).enableRLS();
  
  export const priceVersions = pgTable(
    "price_versions",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      brandId: uuid("brand_id")
        .notNull()
        .references(() => brands.id, { onDelete: "restrict" }),
      serviceCatalogId: uuid("service_catalog_id")
        .notNull()
        .references(() => serviceCatalog.id, { onDelete: "restrict" }),
      amountMinor: integer("amount_minor").notNull(),
      currency: text("currency").notNull(),
      effectiveFrom: timestamp("effective_from", { withTimezone: true })
        .defaultNow()
        .notNull(),
      effectiveUntil: timestamp("effective_until", { withTimezone: true }),
    },
    (t) => [
      index("price_versions_brand_service_idx").on(
        t.brandId,
        t.serviceCatalogId,
        t.effectiveFrom,
      ),
      check("price_versions_positive_amount", sql`${t.amountMinor} > 0`),
    ],
  ).enableRLS();
  
  export const businessPlans = pgTable("business_plans", {
    id: uuid("id").defaultRandom().primaryKey(),
    tier: planTierEnum("tier").notNull(),
    monthlyFeeMinor: integer("monthly_fee_minor").notNull().default(0),
    currency: text("currency").notNull().default("KES"),
    teamMemberLimit: integer("team_member_limit"),
    activeCaseLimit: integer("active_case_limit"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  }).enableRLS();
  
  export const orders = pgTable(
    "orders",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      brandId: uuid("brand_id")
        .notNull()
        .references(() => brands.id, { onDelete: "restrict" }),
      caseId: uuid("case_id").references(() => cases.id, {
        onDelete: "set null",
      }),
      ownerUserId: uuid("owner_user_id")
        .notNull()
        .references(() => profiles.id, { onDelete: "restrict" }),
      organizationId: uuid("organization_id").references(
        () => organizations.id,
        { onDelete: "set null" },
      ),
      status: orderStatusEnum("status").default("pending").notNull(),
      amountMinor: integer("amount_minor").notNull(),
      currency: text("currency").notNull(),
      provider: paymentProviderEnum("provider"),
      reference: text("reference").notNull(),
      // Terms + refund policy version the traveler agreed to when paying.
      termsVersion: text("terms_version"),
      // eTAhelp Business: a case charged to this invoice (status "invoiced")…
      invoiceId: uuid("invoice_id").references((): AnyPgColumn => invoices.id, { onDelete: "set null" }),
      // …or a payment that settles this invoice (no case).
      settlesInvoiceId: uuid("settles_invoice_id").references((): AnyPgColumn => invoices.id, { onDelete: "set null" }),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("orders_reference_uidx").on(t.reference),
      index("orders_brand_created_idx").on(t.brandId, t.createdAt),
      index("orders_owner_created_idx").on(t.ownerUserId, t.createdAt),
      index("orders_invoice_idx").on(t.invoiceId),
      check("orders_positive_amount", sql`${t.amountMinor} > 0`),
    ],
  ).enableRLS();
  
  // eTAhelp Business: one invoice per organisation per calendar month (Nairobi
  // time). Cases are added while it's "open"; on the 1st it's "issued" with a
  // frozen total and due date; it becomes "paid" by Paystack or bank transfer.
  export const INVOICE_STATUSES = ["open", "issued", "paid", "void"] as const;
  export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

  export const invoices = pgTable(
    "invoices",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      organizationId: uuid("organization_id")
        .notNull()
        .references(() => organizations.id, { onDelete: "restrict" }),
      number: text("number").notNull(),
      status: text("status").$type<InvoiceStatus>().default("open").notNull(),
      currency: text("currency").notNull(),
      periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
      periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
      totalMinor: integer("total_minor"),
      issuedAt: timestamp("issued_at", { withTimezone: true }),
      dueAt: timestamp("due_at", { withTimezone: true }),
      paidAt: timestamp("paid_at", { withTimezone: true }),
      paidMethod: text("paid_method"),
      paidNote: text("paid_note"),
      markedPaidByUserId: uuid("marked_paid_by_user_id").references(() => profiles.id, { onDelete: "set null" }),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
      uniqueIndex("invoices_number_uidx").on(t.number),
      uniqueIndex("invoices_org_period_currency_uidx").on(t.organizationId, t.periodStart, t.currency),
      index("invoices_status_idx").on(t.status),
      check("invoices_status_check", sql`${t.status} in ('open', 'issued', 'paid', 'void')`),
    ],
  ).enableRLS();

  export const payments = pgTable(
    "payments",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      orderId: uuid("order_id")
        .notNull()
        .references(() => orders.id, { onDelete: "restrict" }),
      provider: paymentProviderEnum("provider").notNull(),
      providerEventId: text("provider_event_id").notNull(),
      amountMinor: integer("amount_minor").notNull(),
      currency: text("currency").notNull(),
      status: paymentStatusEnum("status").notNull(),
      rawPayload: jsonb("raw_payload")
        .$type<Record<string, unknown>>()
        .default({})
        .notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      uniqueIndex("payments_provider_event_uidx").on(
        t.provider,
        t.providerEventId,
      ),
      index("payments_order_idx").on(t.orderId),
    ],
  ).enableRLS();
  
  // Full refunds of a paid order. Paystack reports progress by webhook
  // (refund.pending → processing → processed | failed | needs-attention),
  // matched back to the order by its transaction reference.
  export const refunds = pgTable(
    "refunds",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      orderId: uuid("order_id")
        .notNull()
        .references(() => orders.id, { onDelete: "restrict" }),
      provider: paymentProviderEnum("provider").notNull(),
      // Paystack's refund id; null until the API call returns (or when the
      // refund was started from the Paystack dashboard).
      providerRefundId: text("provider_refund_id"),
      amountMinor: integer("amount_minor").notNull(),
      currency: text("currency").notNull(),
      status: refundStatusEnum("status").default("pending").notNull(),
      reason: text("reason").notNull(),
      requestedByUserId: uuid("requested_by_user_id").references(
        () => profiles.id,
        { onDelete: "set null" },
      ),
      lastError: text("last_error"),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [
      index("refunds_order_idx").on(t.orderId, t.createdAt),
      check("refunds_positive_amount", sql`${t.amountMinor} > 0`),
    ],
  ).enableRLS();

  // ─── Data protection ─────────────────────────────────────────────
  
  export const deletionRequests = pgTable(
    "deletion_requests",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      subjectUserId: uuid("subject_user_id").notNull(),
      requestedAt: timestamp("requested_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      status: text("status").notNull().default("pending"),
      completedAt: timestamp("completed_at", { withTimezone: true }),
      progress: jsonb("progress")
        .$type<Record<string, unknown>>()
        .default({})
        .notNull(),
    },
    (t) => [
      index("deletion_requests_subject_status_idx").on(
        t.subjectUserId,
        t.status,
      ),
    ],
  ).enableRLS();
  
  // ─── Staff ───────────────────────────────────────────────────────

  // Platform staff (eTAhelp employees), separate from organization members.
  // Grant with: pnpm --filter @etahelp/db db:grant-staff <email> <role>
  export const staffMembers = pgTable("staff_members", {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: staffRoleEnum("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  }).enableRLS();

  // ─── Settings ────────────────────────────────────────────────────

  // Colours an admin changed on the Appearance page, per brand. Anything not
  // set here falls back to the brand's defaults in packages/brand.
  export const themeSettings = pgTable("theme_settings", {
    brandSlug: text("brand_slug").primaryKey(),
    colors: jsonb("colors").$type<Record<string, string>>().default({}).notNull(),
    // Optional uploaded logo (Staff → Appearance), base64 without the data: prefix.
    // Small by design (capped at 200 KB on upload); null = show the text wordmark.
    logoData: text("logo_data"),
    logoType: text("logo_type"),
    logoUpdatedAt: timestamp("logo_updated_at", { withTimezone: true }),
    updatedByUserId: uuid("updated_by_user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  }).enableRLS();

  // ─── App settings ────────────────────────────────────────────────
  // Small admin-editable values (e.g. the support email address). Each key
  // overrides the matching .env default; deleting a row returns to it.

  export const appSettings = pgTable("app_settings", {
    key: text("key").primaryKey(),
    value: text("value").notNull(),
    updatedByUserId: uuid("updated_by_user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  }).enableRLS();

  // ─── Blog assignments ────────────────────────────────────────────
  // Who is writing which post. Posts themselves are files in the repository
  // (apps/web/content/blog); this only tracks the work.

  export const blogAssignments = pgTable("blog_assignments", {
    id: uuid("id").primaryKey().defaultRandom(),
    stream: text("stream").notNull(),
    category: text("category").notNull(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    question: text("question").notNull(),
    brief: text("brief"),
    dueOn: date("due_on"),
    assigneeUserId: uuid("assignee_user_id").references(() => profiles.id, { onDelete: "set null" }),
    createdByUserId: uuid("created_by_user_id").references(() => profiles.id, { onDelete: "set null" }),
    pullRequestUrl: text("pull_request_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  }).enableRLS();

  // ─── Email outbox ────────────────────────────────────────────────

  export const emailStatusEnum = pgEnum("email_status", [
    "pending", // waiting for its first or next attempt
    "sending", // claimed by a sender until next_attempt_at (a lease)
    "sent",
    "failed", // gave up after the last retry
  ]);

  // Every email is written here first, then sent. A failed send is retried
  // with backoff by /api/cron/send-emails instead of being lost. Bodies hold
  // no personal data (see case-notifications.ts); the address is deleted
  // with the account and old rows are purged.
  export const emailOutbox = pgTable(
    "email_outbox",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      caseId: uuid("case_id").references(() => cases.id, { onDelete: "set null" }),
      kind: text("kind").notNull(),
      toAddress: text("to_address").notNull(),
      subject: text("subject").notNull(),
      textBody: text("text_body").notNull(),
      htmlBody: text("html_body"),
      status: emailStatusEnum("status").default("pending").notNull(),
      attempts: integer("attempts").default(0).notNull(),
      nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      lastError: text("last_error"),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
      sentAt: timestamp("sent_at", { withTimezone: true }),
    },
    (t) => [
      index("email_outbox_due_idx").on(t.status, t.nextAttemptAt),
      index("email_outbox_to_idx").on(t.toAddress),
    ],
  ).enableRLS();

  export const auditLogs = pgTable(
    "audit_logs",
    {
      id: uuid("id").defaultRandom().primaryKey(),
      actorUserId: uuid("actor_user_id").references(() => profiles.id, {
        onDelete: "set null",
      }),
      action: text("action").notNull(),
      targetType: text("target_type").notNull(),
      targetId: uuid("target_id"),
      metadata: jsonb("metadata")
        .$type<Record<string, unknown>>()
        .default({})
        .notNull(),
      createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    },
    (t) => [index("audit_logs_created_idx").on(t.createdAt)],
  ).enableRLS();