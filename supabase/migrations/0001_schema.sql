-- GramaConnect V1.0 — Canonical Schema Migration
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
