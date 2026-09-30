CREATE TABLE public.contact_queue (
  opportunity_id uuid PRIMARY KEY REFERENCES public.opportunities(id) ON DELETE CASCADE,
  tier smallint NOT NULL,
  state text NOT NULL DEFAULT 'QUEUED',
  evidence_signature text,
  attempts integer NOT NULL DEFAULT 0,
  last_attempt_at timestamptz,
  next_retry_at timestamptz,
  last_candidate_id uuid,
  last_result text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.contact_queue TO authenticated;
GRANT ALL ON public.contact_queue TO service_role;
ALTER TABLE public.contact_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read contact queue" ON public.contact_queue FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));
CREATE INDEX contact_queue_state_tier ON public.contact_queue(state, tier);

CREATE OR REPLACE FUNCTION public.run_contact_queue()
 RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE tok text; req_id bigint;
BEGIN
  SELECT token INTO tok FROM public.internal_tokens WHERE name = 'acquisition_cron' LIMIT 1;
  IF tok IS NULL THEN RAISE EXCEPTION 'cron token missing'; END IF;
  SELECT net.http_post(
    url := 'https://tuacybvbnqxojbgpqdns.supabase.co/functions/v1/contact-intel',
    headers := jsonb_build_object('Content-Type','application/json','x-c4-cron-token', tok),
    body := '{"mode":"queue"}'::jsonb, timeout_milliseconds := 300000) INTO req_id;
  RETURN req_id;
END $$;
REVOKE ALL ON FUNCTION public.run_contact_queue() FROM PUBLIC, anon, authenticated;