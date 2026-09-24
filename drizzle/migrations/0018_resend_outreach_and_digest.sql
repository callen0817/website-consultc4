ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS outreach_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS outreach_send_id text,
  ADD COLUMN IF NOT EXISTS outreach_send_error text;

CREATE OR REPLACE FUNCTION public.run_daily_digest()
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tok text; req_id bigint;
BEGIN
  SELECT token INTO tok FROM public.internal_tokens WHERE name = 'acquisition_cron' LIMIT 1;
  IF tok IS NULL THEN RAISE EXCEPTION 'cron token missing'; END IF;
  SELECT net.http_post(
    url := 'https://tuacybvbnqxojbgpqdns.supabase.co/functions/v1/daily-digest',
    headers := jsonb_build_object('Content-Type','application/json','x-c4-cron-token', tok),
    body := '{}'::jsonb, timeout_milliseconds := 60000) INTO req_id;
  RETURN req_id;
END; $$;
REVOKE ALL ON FUNCTION public.run_daily_digest() FROM public, anon, authenticated;

SELECT cron.unschedule('c4-daily-digest') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='c4-daily-digest');
SELECT cron.schedule('c4-daily-digest', '0 11 * * *', 'SELECT public.run_daily_digest();');