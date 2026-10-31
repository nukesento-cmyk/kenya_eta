-- eTAhelp Business: a link for the traveler to upload their own documents.
-- (Hand-written; snapshot updated to match.)
ALTER TABLE "case_travelers" ADD COLUMN IF NOT EXISTS "upload_token_hash" text;--> statement-breakpoint
ALTER TABLE "case_travelers" ADD COLUMN IF NOT EXISTS "upload_token_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "case_travelers" ADD COLUMN IF NOT EXISTS "upload_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "case_travelers" ADD COLUMN IF NOT EXISTS "upload_requested_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "case_travelers" ADD CONSTRAINT "case_travelers_upload_requested_by_user_id_profiles_id_fk" FOREIGN KEY ("upload_requested_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "case_travelers_upload_token_hash_uidx" ON "case_travelers" USING btree ("upload_token_hash");
