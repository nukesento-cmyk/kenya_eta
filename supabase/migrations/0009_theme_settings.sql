CREATE TABLE IF NOT EXISTS "theme_settings" (
	"brand_slug" text PRIMARY KEY NOT NULL,
	"colors" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by_user_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "theme_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "theme_settings" ADD CONSTRAINT "theme_settings_updated_by_user_id_profiles_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
