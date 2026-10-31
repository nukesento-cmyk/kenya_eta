CREATE TABLE IF NOT EXISTS "blog_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stream" text NOT NULL,
	"category" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"question" text NOT NULL,
	"brief" text,
	"due_on" date,
	"assignee_user_id" uuid,
	"created_by_user_id" uuid,
	"pull_request_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blog_assignments_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "blog_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blog_assignments" ADD CONSTRAINT "blog_assignments_assignee_user_id_profiles_id_fk" FOREIGN KEY ("assignee_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_assignments" ADD CONSTRAINT "blog_assignments_created_by_user_id_profiles_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
