CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.acquisition_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sweep_id uuid,
  run_date date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  triggered_by text NOT NULL DEFAULT 'CRON',
  step text NOT NULL,
  source_slug text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'RUNNING',
  records_examined integer NOT NULL DEFAULT 0,
  records_created integer NOT NULL DEFAULT 0,
  records_updated integer NOT NULL DEFAULT 0,
  records_skipped integer NOT NULL DEFAULT 0,
  error_text text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS acquisition_runs_started_idx ON public.acquisition_runs (started_at DESC);
CREATE INDEX IF NOT EXISTS acquisition_runs_source_idx ON public.acquisition_runs (source_slug, started_at DESC);

GRANT SELECT ON public.acquisition_runs TO authenticated;
GRANT ALL ON public.acquisition_runs TO service_role;
ALTER TABLE public.acquisition_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff read acquisition runs" ON public.acquisition_runs;
CREATE POLICY "staff read acquisition runs" ON public.acquisition_runs
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS qualification_pending boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.internal_tokens (
  name text PRIMARY KEY,
  token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.internal_tokens FROM anon;
REVOKE ALL ON public.internal_tokens FROM authenticated;
GRANT ALL ON public.internal_tokens TO service_role;
ALTER TABLE public.internal_tokens ENABLE ROW LEVEL SECURITY;

INSERT INTO public.internal_tokens (name, token)
VALUES ('acquisition_cron', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (name) DO NOTHING;

CREATE OR REPLACE FUNCTION public.verify_acquisition_cron_token(_token text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  stored text;
BEGIN
  SELECT token INTO stored FROM public.internal_tokens WHERE name = 'acquisition_cron' LIMIT 1;
  RETURN stored IS NOT NULL AND _token = stored;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_acquisition_cron_token(text) FROM public;
REVOKE ALL ON FUNCTION public.verify_acquisition_cron_token(text) FROM anon;
REVOKE ALL ON FUNCTION public.verify_acquisition_cron_token(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.verify_acquisition_cron_token(text) TO service_role;