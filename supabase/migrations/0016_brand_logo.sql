-- Uploaded site logo (Staff → Appearance). Null = the text wordmark is shown.
ALTER TABLE "theme_settings" ADD COLUMN IF NOT EXISTS "logo_data" text;--> statement-breakpoint
ALTER TABLE "theme_settings" ADD COLUMN IF NOT EXISTS "logo_type" text;--> statement-breakpoint
ALTER TABLE "theme_settings" ADD COLUMN IF NOT EXISTS "logo_updated_at" timestamp with time zone;
