-- GramaMesh V1.0 — Add State column to villages for India State/District filtering

ALTER TABLE public.villages
  ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'Telangana';

UPDATE public.villages
SET state = 'Telangana'
WHERE id = '11111111-1111-4111-8111-111111111111'
  AND (state IS NULL OR state = '');

DROP POLICY IF EXISTS villages_admin_select_all ON public.villages;
CREATE POLICY villages_admin_select_all ON public.villages
  FOR SELECT TO authenticated
  USING (public.current_user_role() = 'admin');
