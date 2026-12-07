-- GramaMesh V1.0 — Village Geofence Columns for Auto-Detection & Admin Village Management

ALTER TABLE public.villages
  ADD COLUMN IF NOT EXISTS center_lat double precision CHECK (center_lat IS NULL OR (center_lat BETWEEN -90 AND 90)),
  ADD COLUMN IF NOT EXISTS center_lng double precision CHECK (center_lng IS NULL OR (center_lng BETWEEN -180 AND 180)),
  ADD COLUMN IF NOT EXISTS service_radius_km double precision NOT NULL DEFAULT 15 CHECK (service_radius_km > 0);

-- Populate Peddapalli Pilot Village coordinates
UPDATE public.villages
SET center_lat = 18.6161,
    center_lng = 79.3812,
    service_radius_km = 15
WHERE id = '11111111-1111-4111-8111-111111111111'
  AND center_lat IS NULL;

-- Allow village admins to insert new villages in their deployment
DROP POLICY IF EXISTS villages_admin_insert ON public.villages;
CREATE POLICY villages_admin_insert ON public.villages
  FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'admin');
