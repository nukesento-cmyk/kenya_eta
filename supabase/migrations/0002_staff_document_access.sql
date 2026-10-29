-- Custom migration (hand-written).
-- Lets staff reviewers read case documents in the private `documents` bucket.
--
-- is_document_staff() is PL/pgSQL, so its body is only resolved when called.
-- That lets this migration run before the generated migration that creates
-- public.staff_members.

CREATE OR REPLACE FUNCTION public.is_document_staff()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.staff_members s
    WHERE s.user_id = auth.uid()
      AND s.role IN ('admin', 'reviewer')
  );
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.is_document_staff() FROM PUBLIC, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.is_document_staff() TO authenticated;
--> statement-breakpoint
DROP POLICY IF EXISTS "Staff reviewers can read case documents" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "Staff reviewers can read case documents"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'documents' AND public.is_document_staff());
