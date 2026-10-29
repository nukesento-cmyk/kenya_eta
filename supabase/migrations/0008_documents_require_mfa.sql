-- Custom migration (hand-written).
-- Staff may only read case documents from a session that passed the
-- authenticator-app check (aal2). The app already requires this; without it
-- here, a password-only session could call the storage API directly.

CREATE OR REPLACE FUNCTION public.is_document_staff()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    AND EXISTS (
      SELECT 1
      FROM public.staff_members s
      WHERE s.user_id = auth.uid()
        AND s.role IN ('admin', 'reviewer')
    );
END;
$$;
