-- GramaConnect V1.0 — Transactional RPCs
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
