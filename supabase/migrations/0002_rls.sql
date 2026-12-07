-- GramaConnect V1.0 — Row Level Security & Storage Policies
-- Deny by default on all exposed tables; strict village_id isolation.

-- Helper functions with fixed search_path
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND active = true;
$$;

CREATE OR REPLACE FUNCTION public.current_user_village_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT village_id FROM public.profiles WHERE id = auth.uid() AND active = true;
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_village_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_village_id() TO authenticated;

-- Enable RLS on all 16 tables
ALTER TABLE public.villages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- villages: active villages readable for onboarding/catalog
CREATE POLICY villages_select_active ON public.villages
  FOR SELECT TO anon, authenticated
  USING (active = true);

CREATE POLICY villages_admin_update ON public.villages
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'admin' AND id = public.current_user_village_id())
  WITH CHECK (public.current_user_role() = 'admin' AND id = public.current_user_village_id());

-- profiles: read own profile, or admin reads own village profiles (never cross-village)
CREATE POLICY profiles_select_own_or_village_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR (public.current_user_role() = 'admin' AND village_id = public.current_user_village_id())
  );

-- Note: display_name/phone updates only; role, village_id, active protected via column privileges or RPC
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND village_id = (SELECT p.village_id FROM public.profiles p WHERE p.id = auth.uid())
    AND active = (SELECT p.active FROM public.profiles p WHERE p.id = auth.uid())
  );

-- worker_profiles: worker reads own; village admin reads own village workers
CREATE POLICY worker_profiles_select ON public.worker_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      public.current_user_role() = 'admin'
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = worker_profiles.user_id
          AND p.village_id = public.current_user_village_id()
      )
    )
  );

-- service_categories: active categories readable in village (anon sees active catalog for landing)
CREATE POLICY categories_select ON public.service_categories
  FOR SELECT TO anon, authenticated
  USING (
    (auth.uid() IS NULL AND active = true)
    OR (village_id = public.current_user_village_id() AND (active = true OR public.current_user_role() = 'admin'))
  );

CREATE POLICY categories_admin_all ON public.service_categories
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'admin' AND village_id = public.current_user_village_id())
  WITH CHECK (public.current_user_role() = 'admin' AND village_id = public.current_user_village_id());

-- worker_skills: worker reads own; admin manages own village
CREATE POLICY worker_skills_select ON public.worker_skills
  FOR SELECT TO authenticated
  USING (
    worker_id = auth.uid()
    OR (
      public.current_user_role() = 'admin'
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = worker_skills.worker_id
          AND p.village_id = public.current_user_village_id()
      )
    )
  );

-- worker_locations: strictly private to worker only (never public or other users)
CREATE POLICY worker_locations_own ON public.worker_locations
  FOR ALL TO authenticated
  USING (worker_id = auth.uid() AND public.current_user_role() = 'worker')
  WITH CHECK (worker_id = auth.uid() AND public.current_user_role() = 'worker');

-- service_requests: resident reads own; assigned worker reads assigned; admin reads own village
CREATE POLICY service_requests_select ON public.service_requests
  FOR SELECT TO authenticated
  USING (
    village_id = public.current_user_village_id()
    AND (
      resident_id = auth.uid()
      OR assignee_id = auth.uid()
      OR public.current_user_role() = 'admin'
    )
  );

-- request_locations: resident owner, CURRENT assigned worker, or village admin only
CREATE POLICY request_locations_select ON public.request_locations
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_locations.request_id
        AND sr.village_id = public.current_user_village_id()
        AND (
          sr.resident_id = auth.uid()
          OR sr.assignee_id = auth.uid()
          OR public.current_user_role() = 'admin'
        )
    )
  );

-- request_offers: worker reads own offers; village admin reads own village offers
CREATE POLICY request_offers_select ON public.request_offers
  FOR SELECT TO authenticated
  USING (
    worker_id = auth.uid()
    OR (
      public.current_user_role() = 'admin'
      AND EXISTS (
        SELECT 1 FROM public.service_requests sr
        WHERE sr.id = request_offers.request_id
          AND sr.village_id = public.current_user_village_id()
      )
    )
  );

-- request_events: visible to request owner, current assignee, or village admin
CREATE POLICY request_events_select ON public.request_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_events.request_id
        AND sr.village_id = public.current_user_village_id()
        AND (
          sr.resident_id = auth.uid()
          OR sr.assignee_id = auth.uid()
          OR public.current_user_role() = 'admin'
        )
    )
  );

-- request_media: visible to request owner, current assignee, or village admin
CREATE POLICY request_media_select ON public.request_media
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = request_media.request_id
        AND sr.village_id = public.current_user_village_id()
        AND (
          sr.resident_id = auth.uid()
          OR sr.assignee_id = auth.uid()
          OR public.current_user_role() = 'admin'
        )
    )
  );

-- service_quotes & payment_records: same visibility
CREATE POLICY service_quotes_select ON public.service_quotes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = service_quotes.request_id
        AND sr.village_id = public.current_user_village_id()
        AND (
          sr.resident_id = auth.uid()
          OR sr.assignee_id = auth.uid()
          OR public.current_user_role() = 'admin'
        )
    )
  );

CREATE POLICY payment_records_select ON public.payment_records
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      WHERE sr.id = payment_records.request_id
        AND sr.village_id = public.current_user_village_id()
        AND (
          sr.resident_id = auth.uid()
          OR sr.assignee_id = auth.uid()
          OR public.current_user_role() = 'admin'
        )
    )
  );

-- notifications: strictly recipient only
CREATE POLICY notifications_own_select ON public.notifications
  FOR SELECT TO authenticated
  USING (recipient_id = auth.uid());

CREATE POLICY notifications_own_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

-- reviews: resident owner, reviewed worker, or village admin
CREATE POLICY reviews_select ON public.reviews
  FOR SELECT TO authenticated
  USING (
    resident_id = auth.uid()
    OR worker_id = auth.uid()
    OR (
      public.current_user_role() = 'admin'
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = reviews.resident_id
          AND p.village_id = public.current_user_village_id()
      )
    )
  );

-- announcements: village residents/workers see active non-expired; admin manages own village
CREATE POLICY announcements_select ON public.announcements
  FOR SELECT TO authenticated
  USING (
    village_id = public.current_user_village_id()
    AND (
      public.current_user_role() = 'admin'
      OR expires_at IS NULL
      OR expires_at > timezone('utc', now())
    )
  );

CREATE POLICY announcements_admin_all ON public.announcements
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'admin' AND village_id = public.current_user_village_id())
  WITH CHECK (public.current_user_role() = 'admin' AND village_id = public.current_user_village_id());

-- Private Storage bucket for request photos and completion evidence
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'request-media',
  'request-media',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY request_media_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'request-media'
    AND EXISTS (
      SELECT 1 FROM public.request_media rm
      JOIN public.service_requests sr ON sr.id = rm.request_id
      WHERE rm.object_path = storage.objects.name
        AND sr.village_id = public.current_user_village_id()
        AND (
          sr.resident_id = auth.uid()
          OR sr.assignee_id = auth.uid()
          OR public.current_user_role() = 'admin'
        )
    )
  );
