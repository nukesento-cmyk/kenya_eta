-- eTAhelp Business: organisations, invitations and the travelers an
-- organisation applies for. (Hand-written; snapshot updated to match.)

ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "kind" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "created_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_created_by_user_id_profiles_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint

-- One organisation per person, for now.
DROP INDEX IF EXISTS "org_members_user_idx";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_members_user_uidx" ON "organization_members" USING btree ("user_id");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "organization_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role" "organization_role" DEFAULT 'member' NOT NULL,
	"token_hash" text NOT NULL,
	"invited_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "organization_invites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "organization_invites" ADD CONSTRAINT "organization_invites_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_invites" ADD CONSTRAINT "organization_invites_invited_by_user_id_profiles_id_fk" FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_invites_token_hash_uidx" ON "organization_invites" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_invites_org_idx" ON "organization_invites" USING btree ("organization_id");--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "case_travelers" (
	"case_id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"consent_status" text DEFAULT 'not_requested' NOT NULL,
	"consent_token_hash" text,
	"consent_token_expires_at" timestamp with time zone,
	"consent_requested_at" timestamp with time zone,
	"consent_requested_by_user_id" uuid,
	"consent_responded_at" timestamp with time zone,
	"consent_answers_hash" text,
	"consent_decline_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "case_travelers_consent_status" CHECK ("case_travelers"."consent_status" in ('not_requested', 'pending', 'confirmed', 'declined'))
);
--> statement-breakpoint
ALTER TABLE "case_travelers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "case_travelers" ADD CONSTRAINT "case_travelers_case_id_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_travelers" ADD CONSTRAINT "case_travelers_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_travelers" ADD CONSTRAINT "case_travelers_consent_requested_by_user_id_profiles_id_fk" FOREIGN KEY ("consent_requested_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "case_travelers_token_hash_uidx" ON "case_travelers" USING btree ("consent_token_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "case_travelers_org_idx" ON "case_travelers" USING btree ("organization_id");--> statement-breakpoint

-- Storage: members of an organisation can upload and read documents for the
-- organisation's cases, as the case owner already can (seed.sql). Suspension
-- is enforced by the app (no new cases, payments or invitations), so a
-- suspended organisation can still see its own work.
-- SECURITY DEFINER so the check doesn't depend on table policies.
CREATE OR REPLACE FUNCTION public.is_case_org_member(case_folder text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.cases c
    JOIN public.organization_members m ON m.organization_id = c.organization_id
    WHERE c.id::text = case_folder
      AND c.deleted_at IS NULL
      AND m.user_id = auth.uid()
  );
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.is_case_org_member(text) FROM PUBLIC, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.is_case_org_member(text) TO authenticated;
--> statement-breakpoint
DROP POLICY IF EXISTS "Organisation members can upload to their cases" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "Organisation members can upload to their cases"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'documents' AND public.is_case_org_member(split_part(name, '/', 1)));
--> statement-breakpoint
DROP POLICY IF EXISTS "Organisation members can read their case documents" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "Organisation members can read their case documents"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'documents' AND public.is_case_org_member(split_part(name, '/', 1)));
