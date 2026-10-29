-- Custom migration (hand-written).
-- Locks every public table against Supabase's auto-generated REST API.
--
-- Why: the publishable (anon) key ships to every browser, and Supabase grants
-- the `anon` and `authenticated` roles access to tables in `public` by
-- default. Without RLS, anyone could read cases, answers and payments with
-- that key. The app itself talks to Postgres through Drizzle as the `postgres`
-- role, which bypasses RLS, so app behaviour is unchanged.
--
-- RLS on + no policy = no access through the API. The one policy below exists
-- because the storage upload/read policies (seed.sql) check case ownership.

DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
--> statement-breakpoint
-- Anonymous visitors never need table access.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
--> statement-breakpoint
DROP POLICY IF EXISTS "Travelers can read their own cases" ON public.cases;
--> statement-breakpoint
CREATE POLICY "Travelers can read their own cases"
ON public.cases FOR SELECT
TO authenticated
USING (owner_user_id = auth.uid());
