-- Activate only after the previous scheduler is paused and the C4 Worker is live.
BEGIN;
CREATE OR REPLACE FUNCTION public.run_auto_outreach()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE tok text; req_id bigint;
BEGIN
  SELECT token INTO tok FROM public.internal_tokens WHERE name = 'acquisition_cron' LIMIT 1;
  IF tok IS NULL THEN RAISE EXCEPTION 'cron token missing'; END IF;
  SELECT net.http_post(url := 'https://consultc4.com/functions/v1/auto-outreach',
    headers := jsonb_build_object('Content-Type','application/json','x-c4-cron-token', tok),
    body := '{}'::jsonb, timeout_milliseconds := 300000) INTO req_id;
  RETURN req_id;
END $function$
;
REVOKE ALL ON FUNCTION public.run_auto_outreach(), public.run_daily_acquisition(),
 public.run_contact_queue(), public.run_daily_digest(), public.expire_stale_leads()
 FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('c4-daily-acquisition','15 9 * * *','SELECT public.run_daily_acquisition()');
SELECT cron.schedule('c4-contact-queue-1','0 10 * * *','SELECT public.run_contact_queue()');
SELECT cron.schedule('c4-contact-queue-2','20 10 * * *','SELECT public.run_contact_queue()');
SELECT cron.schedule('c4-contact-queue-3','40 10 * * *','SELECT public.run_contact_queue()');
SELECT cron.schedule('c4-expire-stale-leads','30 8 * * *','SELECT public.expire_stale_leads()');
SELECT cron.schedule('c4-outreach-inbox','*/15 * * * *','SELECT public.run_outreach_inbox() WHERE EXISTS (SELECT FROM public.outreach_inbox WHERE token_box IS NOT NULL)');
SELECT cron.schedule('c4-daily-digest','0 11 * * *','SELECT public.run_daily_digest()');
SELECT cron.schedule('c4-auto-outreach','0 14 * * 1-5','SELECT public.run_auto_outreach()');
SELECT cron.schedule('c4-access-notices','* * * * *','SELECT public.run_access_notices()');
COMMIT;
SELECT jobname,active FROM cron.job ORDER BY jobname;
