ALTER TABLE public.contact_queue
  ADD COLUMN IF NOT EXISTS contactability_state text,
  ADD COLUMN IF NOT EXISTS email_evidence_class text,
  ADD COLUMN IF NOT EXISTS sweep_version text;

ALTER TABLE public.contact_pilot_runs
  ADD COLUMN IF NOT EXISTS lease_holder text,
  ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz;

CREATE INDEX IF NOT EXISTS contact_queue_contactability_state_idx
  ON public.contact_queue(contactability_state);

CREATE OR REPLACE FUNCTION public.acquire_contact_queue_lease(_holder text, _ttl_seconds integer DEFAULT 180)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE acquired boolean := false;
BEGIN
  UPDATE public.contact_pilot_runs
  SET lease_holder = _holder,
      lease_expires_at = now() + make_interval(secs => greatest(30, least(_ttl_seconds, 600)))
  WHERE label = 'OPERATIONAL_QUEUE'
    AND (lease_expires_at IS NULL OR lease_expires_at < now() OR lease_holder = _holder);
  GET DIAGNOSTICS acquired = ROW_COUNT;
  RETURN acquired;
END;
$$;

REVOKE ALL ON FUNCTION public.acquire_contact_queue_lease(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_contact_queue_lease(text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.release_contact_queue_lease(_holder text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  UPDATE public.contact_pilot_runs
  SET lease_holder = NULL, lease_expires_at = NULL
  WHERE label = 'OPERATIONAL_QUEUE' AND lease_holder = _holder;
$$;

REVOKE ALL ON FUNCTION public.release_contact_queue_lease(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_contact_queue_lease(text) TO service_role;