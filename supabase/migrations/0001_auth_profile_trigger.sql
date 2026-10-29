-- Custom migration (hand-written, not generated from schema.ts).
-- Creates a public.profiles row for every new Supabase Auth user, so that
-- cases/orders (which FK to profiles.id) work immediately after sign-up.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- profiles.email is NOT NULL; skip identities without an email
  -- (phone / anonymous sign-ins) instead of failing the sign-up.
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', '')
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
--> statement-breakpoint
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
--> statement-breakpoint
-- Backfill users who signed up before the trigger existed
-- (replaces the manual snippet in supabase/snippets).
INSERT INTO public.profiles (id, email, full_name)
SELECT u.id, u.email, NULLIF(u.raw_user_meta_data ->> 'full_name', '')
FROM auth.users u
WHERE u.email IS NOT NULL
ON CONFLICT DO NOTHING;
