-- GramaConnect V1.0 — Quotes, Reviews, Payments, Dispute Resolution & Retention RPCs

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
