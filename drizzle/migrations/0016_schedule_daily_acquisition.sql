CREATE OR REPLACE FUNCTION public.run_daily_acquisition()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tok text;
BEGIN
  SELECT token INTO tok FROM public.internal_tokens WHERE name = 'acquisition_cron' LIMIT 1;
  IF tok IS NULL THEN
    RAISE EXCEPTION 'acquisition cron token missing';
  END IF;

  PERFORM extensions.http_post(
    url := 'https://tuacybvbnqxojbgpqdns.supabase.co/functions/v1/daily-acquisition',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-c4-cron-token', tok),
    body := jsonb_build_object('step', 'all', 'windowDays', 3, 'limit', 200),
    timeout_milliseconds := 600000
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_daily_acquisition() FROM public;
REVOKE ALL ON FUNCTION public.run_daily_acquisition() FROM anon;
REVOKE ALL ON FUNCTION public.run_daily_acquisition() FROM authenticated;

SELECT cron.unschedule('c4-daily-acquisition')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'c4-daily-acquisition');

SELECT cron.schedule('c4-daily-acquisition', '15 9 * * *', 'SELECT public.run_daily_acquisition();');