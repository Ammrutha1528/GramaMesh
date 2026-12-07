-- GramaConnect V1.0 â€” Canonical Schema Migration
-- 16 tables, strict constraints, village isolation, and concurrency indexes

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enums
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('resident', 'worker', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.worker_approval_status AS ENUM ('pending', 'approved', 'rejected', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.service_type AS ENUM ('private', 'civic');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.request_priority AS ENUM ('low', 'normal', 'high', 'urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.location_source AS ENUM ('gps', 'pin', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.request_status AS ENUM (
    'PENDING_REVIEW',
    'OPEN',
    'ASSIGNED',
    'EN_ROUTE',
    'IN_PROGRESS',
    'AWAITING_CONFIRMATION',
    'COMPLETED',
    'ESCALATED',
    'DISPUTED',
    'CANCELLED',
    'REJECTED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.offer_status AS ENUM ('pending', 'accepted', 'declined', 'expired', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.quote_status AS ENUM ('pending', 'approved', 'rejected', 'superseded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM ('unpaid', 'paid_cash', 'paid_manual', 'waived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.media_kind AS ENUM ('request_photo', 'completion_evidence');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. villages
CREATE TABLE IF NOT EXISTS public.villages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  district text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  radius_config jsonb NOT NULL DEFAULT '{
    "rounds": [
      {"round": 1, "radiusKm": 1, "delaySeconds": 0},
      {"round": 2, "radiusKm": 3, "delaySeconds": 30},
      {"round": 3, "radiusKm": 5, "delaySeconds": 60}
    ],
    "escalateAfterSeconds": 90,
    "maxOffersPerRound": 10,
    "staleLocationMinutes": 15,
    "maxAccuracyMeters": 500
  }'::jsonb
);

-- 2. profiles (extended with private phone + phone_verified_at for Mobile OTP)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  village_id uuid NOT NULL REFERENCES public.villages(id),
  display_name text NOT NULL,
  phone text,
  phone_verified_at timestamptz,
  role public.user_role NOT NULL DEFAULT 'resident',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 3. worker_profiles
CREATE TABLE IF NOT EXISTS public.worker_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  approval public.worker_approval_status NOT NULL DEFAULT 'pending',
  availability boolean NOT NULL DEFAULT false,
  capacity int NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 4. service_categories
CREATE TABLE IF NOT EXISTS public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id uuid NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  slug text NOT NULL,
  title text NOT NULL,
  type public.service_type NOT NULL,
  icon_key text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (village_id, slug)
);

-- 5. worker_skills
CREATE TABLE IF NOT EXISTS public.worker_skills (
  worker_id uuid NOT NULL REFERENCES public.worker_profiles(user_id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.service_categories(id) ON DELETE CASCADE,
  PRIMARY KEY (worker_id, category_id)
);

-- 6. worker_locations (private, never public)
CREATE TABLE IF NOT EXISTS public.worker_locations (
  worker_id uuid PRIMARY KEY REFERENCES public.worker_profiles(user_id) ON DELETE CASCADE,
  lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  accuracy_m double precision NOT NULL CHECK (accuracy_m >= 0),
  captured_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 7. service_requests
CREATE TABLE IF NOT EXISTS public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id uuid NOT NULL REFERENCES public.villages(id),
  resident_id uuid NOT NULL REFERENCES public.profiles(id),
  category_id uuid NOT NULL REFERENCES public.service_categories(id),
  assignee_id uuid REFERENCES public.profiles(id),
  client_request_id uuid NOT NULL,
  summary text NOT NULL,
  description text NOT NULL,
  priority public.request_priority NOT NULL DEFAULT 'normal',
  status public.request_status NOT NULL DEFAULT 'OPEN',
  dispatch_cycle int NOT NULL DEFAULT 1 CHECK (dispatch_cycle >= 1),
  round int NOT NULL DEFAULT 0 CHECK (round >= 0),
  next_dispatch_at timestamptz,
  dispatch_started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  version int NOT NULL DEFAULT 1 CHECK (version >= 1),
  UNIQUE (resident_id, client_request_id)
);

-- 8. request_locations (kept separate from broad offer queries)
CREATE TABLE IF NOT EXISTS public.request_locations (
  request_id uuid PRIMARY KEY REFERENCES public.service_requests(id) ON DELETE CASCADE,
  lat double precision CHECK (lat IS NULL OR (lat BETWEEN -90 AND 90)),
  lng double precision CHECK (lng IS NULL OR (lng BETWEEN -180 AND 180)),
  address text NOT NULL,
  source public.location_source NOT NULL,
  accuracy_m double precision CHECK (accuracy_m IS NULL OR accuracy_m >= 0)
);

-- 9. request_offers
CREATE TABLE IF NOT EXISTS public.request_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  worker_id uuid NOT NULL REFERENCES public.worker_profiles(user_id) ON DELETE CASCADE,
  cycle int NOT NULL CHECK (cycle >= 1),
  distance_km double precision NOT NULL CHECK (distance_km >= 0),
  status public.offer_status NOT NULL DEFAULT 'pending',
  expires_at timestamptz NOT NULL,
  UNIQUE (request_id, cycle, worker_id)
);

-- 10. request_events
CREATE TABLE IF NOT EXISTS public.request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES public.profiles(id),
  from_status public.request_status,
  to_status public.request_status NOT NULL,
  reason text,
  operation_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 11. request_media
CREATE TABLE IF NOT EXISTS public.request_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  uploader_id uuid NOT NULL REFERENCES public.profiles(id),
  kind public.media_kind NOT NULL,
  object_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 12. service_quotes
CREATE TABLE IF NOT EXISTS public.service_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  amount_minor int NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL DEFAULT 'INR',
  status public.quote_status NOT NULL DEFAULT 'pending',
  version int NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 13. payment_records
CREATE TABLE IF NOT EXISTS public.payment_records (
  request_id uuid PRIMARY KEY REFERENCES public.service_requests(id) ON DELETE CASCADE,
  method text NOT NULL CHECK (method IN ('cash', 'manual')),
  amount_minor int NOT NULL CHECK (amount_minor >= 0),
  status public.payment_status NOT NULL DEFAULT 'unpaid'
);

-- 14. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_id uuid REFERENCES public.service_requests(id) ON DELETE CASCADE,
  event_key text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (recipient_id, event_key)
);

-- 15. reviews
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.service_requests(id) ON DELETE CASCADE,
  resident_id uuid NOT NULL REFERENCES public.profiles(id),
  worker_id uuid NOT NULL REFERENCES public.profiles(id),
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 16. announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  village_id uuid NOT NULL REFERENCES public.villages(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id),
  title text NOT NULL,
  body text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  expires_at timestamptz
);

-- Required Indexes
CREATE INDEX IF NOT EXISTS idx_requests_village_status_created
  ON public.service_requests (village_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_requests_due_dispatch
  ON public.service_requests (next_dispatch_at)
  WHERE status = 'OPEN' AND next_dispatch_at IS NOT NULL;

-- Capacity=1 invariant: at most one active assignment per worker
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_assignment_per_worker
  ON public.service_requests (assignee_id)
  WHERE assignee_id IS NOT NULL
    AND status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS', 'AWAITING_CONFIRMATION', 'DISPUTED');

CREATE INDEX IF NOT EXISTS idx_offers_worker_status_expires
  ON public.request_offers (worker_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_worker_skills_category_worker
  ON public.worker_skills (category_id, worker_id);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read
  ON public.notifications (recipient_id, read_at);

CREATE INDEX IF NOT EXISTS idx_profiles_village_role
  ON public.profiles (village_id, role);

-- Safe Auth Trigger: auto-provision profile on signup (never grants admin)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_village_id uuid;
  v_requested_role text;
  v_final_role public.user_role;
  v_display_name text;
BEGIN
  -- Resolve village_id from metadata or fallback to first active pilot village
  BEGIN
    v_village_id := (NEW.raw_user_meta_data ->> 'village_id')::uuid;
  EXCEPTION WHEN OTHERS THEN
    v_village_id := NULL;
  END;

  IF v_village_id IS NULL THEN
    SELECT id INTO v_village_id FROM public.villages WHERE active = true ORDER BY name ASC LIMIT 1;
  END IF;

  -- If no village exists yet, skip until seed runs
  IF v_village_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_requested_role := COALESCE(NEW.raw_user_meta_data ->> 'requested_role', 'resident');
  IF v_requested_role = 'worker' THEN
    v_final_role := 'worker';
  ELSE
    -- Public signup must NEVER grant admin privileges
    v_final_role := 'resident';
  END IF;

  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    COALESCE(NEW.phone, 'Village Member')
  );

  INSERT INTO public.profiles (id, village_id, display_name, phone, phone_verified_at, role)
  VALUES (
    NEW.id,
    v_village_id,
    v_display_name,
    COALESCE(NEW.phone, NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), '')),
    NEW.phone_confirmed_at,
    v_final_role
  )
  ON CONFLICT (id) DO UPDATE SET
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    phone_verified_at = COALESCE(EXCLUDED.phone_verified_at, public.profiles.phone_verified_at);

  IF v_final_role = 'worker' THEN
    INSERT INTO public.worker_profiles (user_id, approval, availability, capacity)
    VALUES (NEW.id, 'pending', false, 1)
    ON CONFLICT (user_id) DO NOTHING;

    -- Save requested skills if provided during worker registration
    IF jsonb_typeof(NEW.raw_user_meta_data -> 'requested_skills') = 'array' THEN
      INSERT INTO public.worker_skills (worker_id, category_id)
      SELECT NEW.id, sc.id
      FROM public.service_categories sc
      WHERE sc.village_id = v_village_id
        AND sc.active = true
        AND sc.id::text IN (
          SELECT jsonb_array_elements_text(NEW.raw_user_meta_data -> 'requested_skills')
        )
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
-- GramaConnect V1.0 â€” Row Level Security & Storage Policies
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
-- GramaConnect V1.0 â€” Transactional RPCs
-- All shared business rules live in atomic PostgreSQL functions with fixed search_path.

CREATE OR REPLACE FUNCTION public.haversine_km(
  lat1 double precision,
  lng1 double precision,
  lat2 double precision,
  lng2 double precision
)
RETURNS double precision
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 2 * 6371 * asin(
    least(1.0, sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
    ))
  );
$$;

-- 1. Create service request (idempotent by resident_id + client_request_id)
CREATE OR REPLACE FUNCTION public.create_service_request(
  p_category_id uuid,
  p_summary text,
  p_description text,
  p_priority public.request_priority,
  p_lat double precision,
  p_lng double precision,
  p_address text,
  p_source public.location_source,
  p_accuracy_m double precision,
  p_client_request_id uuid
)
RETURNS public.service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_cat public.service_categories%ROWTYPE;
  v_existing public.service_requests%ROWTYPE;
  v_req public.service_requests%ROWTYPE;
  v_initial_status public.request_status;
  v_now timestamptz := timezone('utc', now());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid AND active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN_PROFILE' USING ERRCODE = '42501';
  END IF;

  -- Idempotency check
  SELECT * INTO v_existing
  FROM public.service_requests
  WHERE resident_id = v_uid AND client_request_id = p_client_request_id;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  SELECT * INTO v_cat
  FROM public.service_categories
  WHERE id = p_category_id AND village_id = v_profile.village_id AND active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_CATEGORY' USING ERRCODE = '22023';
  END IF;

  v_initial_status := CASE WHEN v_cat.type = 'civic' THEN 'PENDING_REVIEW' ELSE 'OPEN' END;

  INSERT INTO public.service_requests (
    village_id, resident_id, category_id, client_request_id,
    summary, description, priority, status,
    dispatch_cycle, round,
    dispatch_started_at, next_dispatch_at
  )
  VALUES (
    v_profile.village_id, v_uid, p_category_id, p_client_request_id,
    p_summary, p_description, p_priority, v_initial_status,
    1, 0,
    CASE WHEN v_initial_status = 'OPEN' AND p_lat IS NOT NULL AND p_lng IS NOT NULL THEN v_now ELSE NULL END,
    CASE WHEN v_initial_status = 'OPEN' AND p_lat IS NOT NULL AND p_lng IS NOT NULL THEN v_now ELSE NULL END
  )
  RETURNING * INTO v_req;

  INSERT INTO public.request_locations (request_id, lat, lng, address, source, accuracy_m)
  VALUES (v_req.id, p_lat, p_lng, p_address, p_source, p_accuracy_m);

  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
  VALUES (v_req.id, v_uid, NULL, v_initial_status, 'Request submitted', p_client_request_id);

  -- Dispatch round 1 immediately if private + coordinates provided
  IF v_initial_status = 'OPEN' AND p_lat IS NOT NULL AND p_lng IS NOT NULL THEN
    PERFORM public.dispatch_request_round(v_req.id);
    SELECT * INTO v_req FROM public.service_requests WHERE id = v_req.id;
  END IF;

  RETURN v_req;
END;
$$;

-- 2. Dispatch request round (idempotent offer insertion + escalation)
CREATE OR REPLACE FUNCTION public.dispatch_request_round(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.service_requests%ROWTYPE;
  v_loc public.request_locations%ROWTYPE;
  v_village public.villages%ROWTYPE;
  v_now timestamptz := timezone('utc', now());
  v_elapsed_sec double precision;
  v_round int := 1;
  v_radius_km double precision := 1.0;
  v_escalate_after double precision := 90.0;
  v_stale_min double precision := 15.0;
  v_max_acc double precision := 500.0;
  v_max_offers int := 10;
  v_next_at timestamptz;
  v_expires_at timestamptz;
  v_worker record;
  v_inserted_count int := 0;
  v_offer_id uuid;
BEGIN
  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.status <> 'OPEN' THEN
    RETURN jsonb_build_object('status', COALESCE(v_req.status::text, 'NOT_FOUND'), 'offersCreated', 0);
  END IF;

  SELECT * INTO v_loc FROM public.request_locations WHERE request_id = v_req.id;
  IF v_loc.lat IS NULL OR v_loc.lng IS NULL THEN
    -- Manual address only: route to admin queue (ESCALATED) instead of fabricating coordinates
    UPDATE public.service_requests
    SET status = 'ESCALATED', next_dispatch_at = NULL, updated_at = v_now, version = version + 1
    WHERE id = v_req.id;

    INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
    VALUES (v_req.id, v_req.resident_id, 'OPEN', 'ESCALATED', 'No GPS/pin coordinates; routed to admin queue', gen_random_uuid());

    RETURN jsonb_build_object('status', 'ESCALATED', 'offersCreated', 0);
  END IF;

  SELECT * INTO v_village FROM public.villages WHERE id = v_req.village_id;
  v_escalate_after := COALESCE((v_village.radius_config ->> 'escalateAfterSeconds')::double precision, 90.0);
  v_stale_min := COALESCE((v_village.radius_config ->> 'staleLocationMinutes')::double precision, 15.0);
  v_max_acc := COALESCE((v_village.radius_config ->> 'maxAccuracyMeters')::double precision, 500.0);
  v_max_offers := COALESCE((v_village.radius_config ->> 'maxOffersPerRound')::int, 10);

  IF v_req.dispatch_started_at IS NULL THEN
    v_req.dispatch_started_at := v_now;
  END IF;

  v_elapsed_sec := EXTRACT(EPOCH FROM (v_now - v_req.dispatch_started_at));

  IF v_elapsed_sec >= v_escalate_after THEN
    UPDATE public.service_requests
    SET status = 'ESCALATED', next_dispatch_at = NULL, updated_at = v_now, version = version + 1
    WHERE id = v_req.id;

    UPDATE public.request_offers
    SET status = 'expired'
    WHERE request_id = v_req.id AND cycle = v_req.dispatch_cycle AND status = 'pending';

    INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
    VALUES (v_req.id, v_req.resident_id, 'OPEN', 'ESCALATED', 'No worker accepted within configured rounds', gen_random_uuid());

    RETURN jsonb_build_object('status', 'ESCALATED', 'offersCreated', 0);
  END IF;

  IF v_elapsed_sec >= 60 THEN
    v_round := 3; v_radius_km := 5.0;
    v_next_at := v_req.dispatch_started_at + interval '90 seconds';
  ELSIF v_elapsed_sec >= 30 THEN
    v_round := 2; v_radius_km := 3.0;
    v_next_at := v_req.dispatch_started_at + interval '60 seconds';
  ELSE
    v_round := 1; v_radius_km := 1.0;
    v_next_at := v_req.dispatch_started_at + interval '30 seconds';
  END IF;

  v_expires_at := v_req.dispatch_started_at + (v_escalate_after || ' seconds')::interval;

  FOR v_worker IN
    SELECT
      wp.user_id AS worker_id,
      public.haversine_km(v_loc.lat, v_loc.lng, wl.lat, wl.lng) AS distance_km
    FROM public.worker_profiles wp
    JOIN public.profiles p ON p.id = wp.user_id
    JOIN public.worker_skills ws ON ws.worker_id = wp.user_id AND ws.category_id = v_req.category_id
    JOIN public.worker_locations wl ON wl.worker_id = wp.user_id
    WHERE p.village_id = v_req.village_id
      AND p.active = true
      AND wp.approval = 'approved'
      AND wp.availability = true
      AND wl.accuracy_m <= v_max_acc
      AND wl.captured_at >= v_now - (v_stale_min || ' minutes')::interval
      AND (
        SELECT count(*) FROM public.service_requests sr_act
        WHERE sr_act.assignee_id = wp.user_id
          AND sr_act.status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS', 'AWAITING_CONFIRMATION', 'DISPUTED')
      ) < wp.capacity
      AND public.haversine_km(v_loc.lat, v_loc.lng, wl.lat, wl.lng) <= v_radius_km
    ORDER BY distance_km ASC, wp.user_id ASC
    LIMIT v_max_offers
  LOOP
    v_offer_id := NULL;
    INSERT INTO public.request_offers (request_id, worker_id, cycle, distance_km, status, expires_at)
    VALUES (v_req.id, v_worker.worker_id, v_req.dispatch_cycle, round(v_worker.distance_km::numeric, 3), 'pending', v_expires_at)
    ON CONFLICT (request_id, cycle, worker_id) DO NOTHING
    RETURNING id INTO v_offer_id;

    IF v_offer_id IS NOT NULL THEN
      v_inserted_count := v_inserted_count + 1;
      INSERT INTO public.notifications (recipient_id, request_id, event_key)
      VALUES (v_worker.worker_id, v_req.id, 'offer:' || v_req.id::text || ':c' || v_req.dispatch_cycle::text)
      ON CONFLICT (recipient_id, event_key) DO NOTHING;
    END IF;
  END LOOP;

  UPDATE public.service_requests
  SET round = GREATEST(round, v_round),
      dispatch_started_at = v_req.dispatch_started_at,
      next_dispatch_at = v_next_at,
      updated_at = v_now
  WHERE id = v_req.id;

  RETURN jsonb_build_object('status', 'OPEN', 'round', v_round, 'offersCreated', v_inserted_count);
END;
$$;

-- 3. Atomic Offer Acceptance (Lock order: service_requests -> worker_profiles)
CREATE OR REPLACE FUNCTION public.accept_request_offer(
  p_offer_id uuid,
  p_operation_id uuid
)
RETURNS public.service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_offer public.request_offers%ROWTYPE;
  v_req public.service_requests%ROWTYPE;
  v_worker public.worker_profiles%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_active_count int;
  v_now timestamptz := timezone('utc', now());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_offer FROM public.request_offers WHERE id = p_offer_id;
  IF NOT FOUND OR v_offer.worker_id <> v_uid THEN
    RAISE EXCEPTION 'OFFER_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Lock request row first
  SELECT * INTO v_req FROM public.service_requests WHERE id = v_offer.request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Idempotent repeat accept by the winning worker
  IF v_req.status = 'ASSIGNED' AND v_req.assignee_id = v_uid THEN
    RETURN v_req;
  END IF;

  IF v_req.status <> 'OPEN' OR v_req.dispatch_cycle <> v_offer.cycle THEN
    RAISE EXCEPTION 'CONFLICT_ALREADY_ASSIGNED' USING ERRCODE = 'P0001';
  END IF;

  IF v_offer.status <> 'pending' OR v_offer.expires_at <= v_now THEN
    RAISE EXCEPTION 'CONFLICT_OFFER_EXPIRED' USING ERRCODE = 'P0001';
  END IF;

  -- Lock worker capacity row second (consistent lock order)
  SELECT * INTO v_worker FROM public.worker_profiles WHERE user_id = v_uid FOR UPDATE;
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid AND active = true;

  IF NOT FOUND OR v_profile.village_id <> v_req.village_id THEN
    RAISE EXCEPTION 'CONFLICT_VILLAGE_MISMATCH' USING ERRCODE = 'P0001';
  END IF;

  IF v_worker.approval <> 'approved' OR v_worker.availability <> true THEN
    RAISE EXCEPTION 'CONFLICT_WORKER_INELIGIBLE' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.worker_skills WHERE worker_id = v_uid AND category_id = v_req.category_id
  ) THEN
    RAISE EXCEPTION 'CONFLICT_SKILL_MISMATCH' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_active_count
  FROM public.service_requests
  WHERE assignee_id = v_uid
    AND status IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS', 'AWAITING_CONFIRMATION', 'DISPUTED');

  IF v_active_count >= v_worker.capacity THEN
    RAISE EXCEPTION 'CONFLICT_CAPACITY_FULL' USING ERRCODE = 'P0001';
  END IF;

  -- Atomic assignment
  UPDATE public.service_requests
  SET assignee_id = v_uid,
      status = 'ASSIGNED',
      next_dispatch_at = NULL,
      updated_at = v_now,
      version = version + 1
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  UPDATE public.request_offers
  SET status = 'accepted'
  WHERE id = v_offer.id;

  UPDATE public.request_offers
  SET status = 'expired'
  WHERE request_id = v_req.id AND id <> v_offer.id AND status = 'pending';

  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
  VALUES (v_req.id, v_uid, 'OPEN', 'ASSIGNED', 'Accepted by worker', p_operation_id)
  ON CONFLICT (operation_id) DO NOTHING;

  INSERT INTO public.notifications (recipient_id, request_id, event_key)
  VALUES (v_req.resident_id, v_req.id, 'assigned:' || v_req.id::text || ':c' || v_req.dispatch_cycle::text)
  ON CONFLICT (recipient_id, event_key) DO NOTHING;

  RETURN v_req;
END;
$$;

-- 4. Worker declines offer
CREATE OR REPLACE FUNCTION public.decline_request_offer(p_offer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  UPDATE public.request_offers
  SET status = 'declined'
  WHERE id = p_offer_id AND worker_id = v_uid AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CONFLICT_OFFER_UNAVAILABLE' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

-- 5. Worker status transition
CREATE OR REPLACE FUNCTION public.transition_request_status(
  p_request_id uuid,
  p_to_status public.request_status,
  p_operation_id uuid,
  p_note text DEFAULT NULL
)
RETURNS public.service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.service_requests%ROWTYPE;
  v_from public.request_status;
  v_now timestamptz := timezone('utc', now());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  IF EXISTS (SELECT 1 FROM public.request_events WHERE operation_id = p_operation_id) THEN
    SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id;
    RETURN v_req;
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.assignee_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN_OR_NOT_FOUND' USING ERRCODE = '42501';
  END IF;

  v_from := v_req.status;
  IF NOT (
    (v_from = 'ASSIGNED' AND p_to_status IN ('EN_ROUTE', 'IN_PROGRESS')) OR
    (v_from = 'EN_ROUTE' AND p_to_status = 'IN_PROGRESS') OR
    (v_from = 'IN_PROGRESS' AND p_to_status = 'AWAITING_CONFIRMATION')
  ) THEN
    RAISE EXCEPTION 'INVALID_TRANSITION' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.service_requests
  SET status = p_to_status, updated_at = v_now, version = version + 1
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
  VALUES (v_req.id, v_uid, v_from, p_to_status, COALESCE(NULLIF(TRIM(p_note), ''), 'Status updated by worker'), p_operation_id);

  INSERT INTO public.notifications (recipient_id, request_id, event_key)
  VALUES (v_req.resident_id, v_req.id, 'status:' || v_req.id::text || ':' || p_to_status::text || ':' || v_req.version::text)
  ON CONFLICT (recipient_id, event_key) DO NOTHING;

  RETURN v_req;
END;
$$;

-- 6. Resident cancels OPEN / PENDING_REVIEW request
CREATE OR REPLACE FUNCTION public.cancel_service_request(
  p_request_id uuid,
  p_reason text
)
RETURNS public.service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.service_requests%ROWTYPE;
  v_from public.request_status;
  v_now timestamptz := timezone('utc', now());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.resident_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN_OR_NOT_FOUND' USING ERRCODE = '42501';
  END IF;

  IF v_req.status = 'CANCELLED' THEN
    RETURN v_req;
  END IF;

  IF v_req.status NOT IN ('OPEN', 'PENDING_REVIEW', 'ESCALATED') THEN
    RAISE EXCEPTION 'CONFLICT_CANNOT_CANCEL_ASSIGNED' USING ERRCODE = 'P0001';
  END IF;

  v_from := v_req.status;
  UPDATE public.service_requests
  SET status = 'CANCELLED', next_dispatch_at = NULL, updated_at = v_now, version = version + 1
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  UPDATE public.request_offers
  SET status = 'revoked'
  WHERE request_id = v_req.id AND status = 'pending';

  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
  VALUES (v_req.id, v_uid, v_from, 'CANCELLED', p_reason, gen_random_uuid());

  RETURN v_req;
END;
$$;

-- 7. Resident confirms or disputes AWAITING_CONFIRMATION
CREATE OR REPLACE FUNCTION public.confirm_or_dispute_request(
  p_request_id uuid,
  p_action text,
  p_operation_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS public.service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.service_requests%ROWTYPE;
  v_to public.request_status;
  v_now timestamptz := timezone('utc', now());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  IF EXISTS (SELECT 1 FROM public.request_events WHERE operation_id = p_operation_id) THEN
    SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id;
    RETURN v_req;
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.resident_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN_OR_NOT_FOUND' USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'AWAITING_CONFIRMATION' THEN
    RAISE EXCEPTION 'CONFLICT_INVALID_STATE' USING ERRCODE = 'P0001';
  END IF;

  v_to := CASE WHEN p_action = 'confirm' THEN 'COMPLETED'::public.request_status ELSE 'DISPUTED'::public.request_status END;

  UPDATE public.service_requests
  SET status = v_to, updated_at = v_now, version = version + 1
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
  VALUES (v_req.id, v_uid, 'AWAITING_CONFIRMATION', v_to, COALESCE(p_reason, 'Resident ' || p_action), p_operation_id);

  IF v_req.assignee_id IS NOT NULL THEN
    INSERT INTO public.notifications (recipient_id, request_id, event_key)
    VALUES (v_req.assignee_id, v_req.id, v_to::text || ':' || v_req.id::text || ':' || v_req.version::text)
    ON CONFLICT (recipient_id, event_key) DO NOTHING;
  END IF;

  RETURN v_req;
END;
$$;

-- 8. Admin verifies worker + assigns skills
CREATE OR REPLACE FUNCTION public.admin_verify_worker(
  p_worker_id uuid,
  p_decision public.worker_approval_status,
  p_reason text,
  p_category_ids uuid[] DEFAULT NULL
)
RETURNS public.worker_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_admin_village uuid;
  v_worker_village uuid;
  v_wp public.worker_profiles%ROWTYPE;
  v_cat_id uuid;
BEGIN
  IF public.current_user_role() <> 'admin' THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  v_admin_village := public.current_user_village_id();
  SELECT village_id INTO v_worker_village FROM public.profiles WHERE id = p_worker_id AND role = 'worker';
  IF NOT FOUND OR v_worker_village <> v_admin_village THEN
    RAISE EXCEPTION 'WORKER_NOT_IN_VILLAGE' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.worker_profiles
  SET approval = p_decision,
      availability = CASE WHEN p_decision <> 'approved' THEN false ELSE availability END,
      updated_at = timezone('utc', now())
  WHERE user_id = p_worker_id
  RETURNING * INTO v_wp;

  IF p_category_ids IS NOT NULL THEN
    DELETE FROM public.worker_skills WHERE worker_id = p_worker_id;
    FOREACH v_cat_id IN ARRAY p_category_ids LOOP
      INSERT INTO public.worker_skills (worker_id, category_id)
      SELECT p_worker_id, sc.id FROM public.service_categories sc
      WHERE sc.id = v_cat_id AND sc.village_id = v_admin_village
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  INSERT INTO public.notifications (recipient_id, request_id, event_key)
  VALUES (p_worker_id, NULL, 'approval:' || p_worker_id::text || ':' || p_decision::text || ':' || extract(epoch from now())::bigint::text)
  ON CONFLICT (recipient_id, event_key) DO NOTHING;

  RETURN v_wp;
END;
$$;

-- 9. Admin assign / reassign / release request
CREATE OR REPLACE FUNCTION public.admin_assign_or_reassign_request(
  p_request_id uuid,
  p_worker_id uuid,
  p_reason text
)
RETURNS public.service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_admin_village uuid := public.current_user_village_id();
  v_req public.service_requests%ROWTYPE;
  v_from public.request_status;
  v_now timestamptz := timezone('utc', now());
BEGIN
  IF public.current_user_role() <> 'admin' THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.village_id <> v_admin_village THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  v_from := v_req.status;

  -- Revoke existing pending offers
  UPDATE public.request_offers
  SET status = 'revoked'
  WHERE request_id = v_req.id AND status = 'pending';

  IF p_worker_id IS NULL THEN
    -- Release back to OPEN with incremented dispatch_cycle
    UPDATE public.service_requests
    SET assignee_id = NULL,
        status = 'OPEN',
        dispatch_cycle = dispatch_cycle + 1,
        round = 0,
        dispatch_started_at = v_now,
        next_dispatch_at = v_now,
        updated_at = v_now,
        version = version + 1
    WHERE id = v_req.id
    RETURNING * INTO v_req;

    INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
    VALUES (v_req.id, v_uid, v_from, 'OPEN', p_reason, gen_random_uuid());

    PERFORM public.dispatch_request_round(v_req.id);
    SELECT * INTO v_req FROM public.service_requests WHERE id = v_req.id;
    RETURN v_req;
  END IF;

  -- Verify target worker in same village & approved
  IF NOT EXISTS (
    SELECT 1 FROM public.worker_profiles wp
    JOIN public.profiles p ON p.id = wp.user_id
    WHERE wp.user_id = p_worker_id AND p.village_id = v_admin_village AND wp.approval = 'approved'
  ) THEN
    RAISE EXCEPTION 'WORKER_INELIGIBLE' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.service_requests
  SET assignee_id = p_worker_id,
      status = 'ASSIGNED',
      dispatch_cycle = dispatch_cycle + 1,
      next_dispatch_at = NULL,
      updated_at = v_now,
      version = version + 1
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
  VALUES (v_req.id, v_uid, v_from, 'ASSIGNED', 'Admin assigned: ' || p_reason, gen_random_uuid());

  INSERT INTO public.notifications (recipient_id, request_id, event_key)
  VALUES (p_worker_id, v_req.id, 'admin_assign:' || v_req.id::text || ':' || v_req.version::text)
  ON CONFLICT (recipient_id, event_key) DO NOTHING;

  RETURN v_req;
END;
$$;

-- Restrict EXECUTE grants
REVOKE ALL ON FUNCTION public.create_service_request(uuid, text, text, public.request_priority, double precision, double precision, text, public.location_source, double precision, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_request_round(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_request_offer(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.decline_request_offer(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_request_status(uuid, public.request_status, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_service_request(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.confirm_or_dispute_request(uuid, text, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_verify_worker(uuid, public.worker_approval_status, text, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_assign_or_reassign_request(uuid, uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_service_request(uuid, text, text, public.request_priority, double precision, double precision, text, public.location_source, double precision, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_request_round(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.accept_request_offer(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_request_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transition_request_status(uuid, public.request_status, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_service_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_or_dispute_request(uuid, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_verify_worker(uuid, public.worker_approval_status, text, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_assign_or_reassign_request(uuid, uuid, text) TO authenticated;
-- GramaConnect V1.0 â€” Quotes, Reviews, Payments, Dispute Resolution & Retention RPCs

-- 1. Submit Review (resident owner only, COMPLETED requests only, 1..5)
CREATE OR REPLACE FUNCTION public.submit_request_review(
  p_request_id uuid,
  p_rating int,
  p_comment text DEFAULT ''
)
RETURNS public.reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.service_requests%ROWTYPE;
  v_rev public.reviews%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id;
  IF NOT FOUND OR v_req.resident_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN_OR_NOT_FOUND' USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'COMPLETED' OR v_req.assignee_id IS NULL THEN
    RAISE EXCEPTION 'CONFLICT_CANNOT_REVIEW' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.reviews (request_id, resident_id, worker_id, rating, comment)
  VALUES (v_req.id, v_uid, v_req.assignee_id, p_rating, NULLIF(TRIM(p_comment), ''))
  ON CONFLICT (request_id) DO UPDATE SET
    rating = public.reviews.rating
  RETURNING * INTO v_rev;

  RETURN v_rev;
END;
$$;

-- 2. Worker creates service quote (private household jobs)
CREATE OR REPLACE FUNCTION public.create_service_quote(
  p_request_id uuid,
  p_amount_minor int
)
RETURNS public.service_quotes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.service_requests%ROWTYPE;
  v_cat_type public.service_type;
  v_next_ver int;
  v_quote public.service_quotes%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.assignee_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN_OR_NOT_FOUND' USING ERRCODE = '42501';
  END IF;

  SELECT type INTO v_cat_type FROM public.service_categories WHERE id = v_req.category_id;
  IF v_cat_type = 'civic' THEN
    RAISE EXCEPTION 'CIVIC_NO_CHARGE' USING ERRCODE = 'P0001';
  END IF;

  IF v_req.status NOT IN ('ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'CONFLICT_INVALID_STATE' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.service_quotes
  SET status = 'superseded'
  WHERE request_id = v_req.id AND status = 'pending';

  SELECT COALESCE(MAX(version), 0) + 1 INTO v_next_ver
  FROM public.service_quotes WHERE request_id = v_req.id;

  INSERT INTO public.service_quotes (request_id, amount_minor, currency, status, version)
  VALUES (v_req.id, p_amount_minor, 'INR', 'pending', v_next_ver)
  RETURNING * INTO v_quote;

  INSERT INTO public.notifications (recipient_id, request_id, event_key)
  VALUES (v_req.resident_id, v_req.id, 'quote:' || v_req.id::text || ':v' || v_next_ver::text)
  ON CONFLICT (recipient_id, event_key) DO NOTHING;

  RETURN v_quote;
END;
$$;

-- 3. Resident approves quote
CREATE OR REPLACE FUNCTION public.approve_service_quote(
  p_request_id uuid,
  p_quote_id uuid
)
RETURNS public.service_quotes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.service_requests%ROWTYPE;
  v_quote public.service_quotes%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id;
  IF NOT FOUND OR v_req.resident_id <> v_uid THEN
    RAISE EXCEPTION 'FORBIDDEN_OR_NOT_FOUND' USING ERRCODE = '42501';
  END IF;

  UPDATE public.service_quotes
  SET status = 'approved'
  WHERE id = p_quote_id AND request_id = p_request_id AND status = 'pending'
  RETURNING * INTO v_quote;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QUOTE_UNAVAILABLE' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.payment_records (request_id, method, amount_minor, status)
  VALUES (p_request_id, 'cash', v_quote.amount_minor, 'unpaid')
  ON CONFLICT (request_id) DO UPDATE SET amount_minor = EXCLUDED.amount_minor;

  RETURN v_quote;
END;
$$;

-- 4. Admin resolves dispute
CREATE OR REPLACE FUNCTION public.admin_resolve_dispute(
  p_request_id uuid,
  p_decision text,
  p_reason text,
  p_worker_id uuid DEFAULT NULL
)
RETURNS public.service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_admin_village uuid := public.current_user_village_id();
  v_req public.service_requests%ROWTYPE;
  v_now timestamptz := timezone('utc', now());
BEGIN
  IF public.current_user_role() <> 'admin' THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM public.service_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_req.village_id <> v_admin_village THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'DISPUTED' THEN
    RAISE EXCEPTION 'CONFLICT_NOT_DISPUTED' USING ERRCODE = 'P0001';
  END IF;

  IF p_decision = 'reopen' THEN
    UPDATE public.service_requests
    SET assignee_id = NULL, status = 'OPEN', dispatch_cycle = dispatch_cycle + 1,
        round = 0, dispatch_started_at = v_now, next_dispatch_at = v_now,
        updated_at = v_now, version = version + 1
    WHERE id = v_req.id RETURNING * INTO v_req;
  ELSIF p_decision = 'reassign' AND p_worker_id IS NOT NULL THEN
    UPDATE public.service_requests
    SET assignee_id = p_worker_id, status = 'ASSIGNED', dispatch_cycle = dispatch_cycle + 1,
        next_dispatch_at = NULL, updated_at = v_now, version = version + 1
    WHERE id = v_req.id RETURNING * INTO v_req;
  ELSIF p_decision = 'complete' THEN
    UPDATE public.service_requests
    SET status = 'COMPLETED', updated_at = v_now, version = version + 1
    WHERE id = v_req.id RETURNING * INTO v_req;
  ELSIF p_decision = 'cancel' THEN
    UPDATE public.service_requests
    SET status = 'CANCELLED', next_dispatch_at = NULL, updated_at = v_now, version = version + 1
    WHERE id = v_req.id RETURNING * INTO v_req;
  ELSE
    RAISE EXCEPTION 'INVALID_DECISION' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.request_events (request_id, actor_id, from_status, to_status, reason, operation_id)
  VALUES (v_req.id, v_uid, 'DISPUTED', v_req.status, 'Dispute resolved (' || p_decision || '): ' || p_reason, gen_random_uuid());

  RETURN v_req;
END;
$$;

-- 5. Retention policy helper: purge worker GPS when offline or > 24h
CREATE OR REPLACE FUNCTION public.purge_stale_worker_locations()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted int;
BEGIN
  DELETE FROM public.worker_locations wl
  USING public.worker_profiles wp
  WHERE wl.worker_id = wp.user_id
    AND (wp.availability = false OR wl.captured_at < timezone('utc', now()) - interval '24 hours');
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_request_review(uuid, int, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_service_quote(uuid, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_service_quote(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_resolve_dispute(uuid, text, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.purge_stale_worker_locations() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.submit_request_review(uuid, int, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_service_quote(uuid, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_service_quote(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_resolve_dispute(uuid, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.purge_stale_worker_locations() TO service_role;
-- GramaMesh V1.0 â€” Village Geofence Columns for Auto-Detection & Admin Village Management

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
-- GramaConnect V1.0 â€” Pilot Village & 16 Canonical Service Categories Seed
-- Run after 0001_schema.sql, 0002_rls.sql, and 0003_rpcs.sql

INSERT INTO public.villages (id, name, district, active)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Peddapalli Pilot Village',
  'Peddapalli',
  true
)
ON CONFLICT (id) DO NOTHING;

-- Seed 16 categories: 9 Private + 7 Civic with stable slugs
INSERT INTO public.service_categories (village_id, slug, title, type, icon_key, active)
VALUES
  -- Private (9)
  ('11111111-1111-4111-8111-111111111111', 'electrician', 'Electrician', 'private', 'zap', true),
  ('11111111-1111-4111-8111-111111111111', 'plumber', 'Plumber', 'private', 'wrench', true),
  ('11111111-1111-4111-8111-111111111111', 'carpenter', 'Carpenter', 'private', 'hammer', true),
  ('11111111-1111-4111-8111-111111111111', 'mechanic', 'Mechanic', 'private', 'cog', true),
  ('11111111-1111-4111-8111-111111111111', 'painter', 'Painter', 'private', 'paintbrush', true),
  ('11111111-1111-4111-8111-111111111111', 'mason', 'Mason', 'private', 'brick-wall', true),
  ('11111111-1111-4111-8111-111111111111', 'home-cleaning', 'Home Cleaning', 'private', 'sparkles', true),
  ('11111111-1111-4111-8111-111111111111', 'appliance-repair', 'Appliance Repair', 'private', 'plug', true),
  ('11111111-1111-4111-8111-111111111111', 'farm-equipment', 'Farm Equipment', 'private', 'tractor', true),
  -- Civic (7)
  ('11111111-1111-4111-8111-111111111111', 'road-repair', 'Road Repair', 'civic', 'construction', true),
  ('11111111-1111-4111-8111-111111111111', 'street-lights', 'Street Lights', 'civic', 'lightbulb', true),
  ('11111111-1111-4111-8111-111111111111', 'garbage-collection', 'Garbage Collection', 'civic', 'trash-2', true),
  ('11111111-1111-4111-8111-111111111111', 'drainage', 'Drainage', 'civic', 'droplets', true),
  ('11111111-1111-4111-8111-111111111111', 'public-water', 'Public Water', 'civic', 'waves', true),
  ('11111111-1111-4111-8111-111111111111', 'tree-maintenance', 'Tree Maintenance', 'civic', 'trees', true),
  ('11111111-1111-4111-8111-111111111111', 'sanitation', 'Sanitation', 'civic', 'shield-check', true)
ON CONFLICT (village_id, slug) DO NOTHING;
