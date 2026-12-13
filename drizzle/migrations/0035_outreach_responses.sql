-- Keep sales responses separate from project approval and delivery history.
-- Snapshot who received the message, even if a researcher later edits a contact.
CREATE TABLE public.outreach_threads (
  opportunity_id uuid PRIMARY KEY REFERENCES public.opportunities(id) ON DELETE CASCADE,
  recipient text NOT NULL,
  subject text NOT NULL,
  sent_at timestamptz NOT NULL,
  checked_at timestamptz,
  reply_at timestamptz,
  disposition text CHECK (disposition IN ('REPLIED','INTERESTED','NOT_INTERESTED','UNSUBSCRIBED')),
  gmail_thread text,
  decided_at timestamptz,
  decision_source text,
  managed_lead_at timestamptz,
  needs_review boolean NOT NULL DEFAULT false
);
CREATE INDEX outreach_poll_order ON public.outreach_threads (checked_at NULLS FIRST, sent_at);
CREATE INDEX outreach_thread_recipient ON public.outreach_threads(recipient);
CREATE TABLE public.outreach_reply_events (
  event_key text PRIMARY KEY,
  opportunity_id uuid NOT NULL REFERENCES public.outreach_threads(opportunity_id) ON DELETE CASCADE,
  received_at timestamptz NOT NULL,
  disposition text NOT NULL,
  source text NOT NULL,
  actor uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outreach_reply_by_project ON public.outreach_reply_events(opportunity_id, received_at DESC);
-- Independent of project deletion. No audience lists or message bodies are exposed to the client.
CREATE TABLE public.outreach_opt_outs (
  recipient text PRIMARY KEY CHECK (recipient = lower(btrim(recipient)) AND recipient <> ''),
  opted_out_at timestamptz NOT NULL
);
CREATE TABLE public.outreach_inbox (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  token_box text, last_success timestamptz, last_attempt timestamptz, problem text,
  lease_until timestamptz NOT NULL DEFAULT '-infinity', lease_id uuid
);
INSERT INTO public.outreach_inbox(problem) VALUES ('NOT_CONNECTED');
ALTER TABLE public.outreach_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_reply_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_opt_outs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.outreach_threads, public.outreach_reply_events, public.outreach_opt_outs, public.outreach_inbox FROM anon, authenticated, PUBLIC;
GRANT ALL ON public.outreach_threads, public.outreach_reply_events, public.outreach_opt_outs, public.outreach_inbox TO service_role;

CREATE OR REPLACE FUNCTION public.track_outreach_send()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.is_demo OR NEW.outreach_sent_at IS NULL THEN RETURN NEW; END IF;
  INSERT INTO outreach_threads(opportunity_id,recipient,subject,sent_at)
  VALUES(NEW.id,lower(btrim(coalesce(NEW.email,''))),coalesce(NEW.outreach_subject,''),NEW.outreach_sent_at)
  ON CONFLICT DO NOTHING;
  IF FOUND AND NOT EXISTS(SELECT 1 FROM opportunity_outcomes WHERE opportunity_id=NEW.id AND stage='CONTACTED' AND NOT is_test) THEN
    INSERT INTO opportunity_outcomes(opportunity_id,stage,occurred_at,attribution)
    VALUES(NEW.id,'CONTACTED',NEW.outreach_sent_at,'{"source":"outreach"}');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER c4_track_send AFTER INSERT OR UPDATE OF outreach_sent_at ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.track_outreach_send();

INSERT INTO public.outreach_threads(opportunity_id,recipient,subject,sent_at)
SELECT id,lower(btrim(coalesce(email,''))),coalesce(outreach_subject,''),outreach_sent_at
FROM public.opportunities WHERE NOT is_demo AND outreach_sent_at IS NOT NULL;

-- Respect replies previously recorded in the action panel on either linked record.
UPDATE public.outreach_threads t SET disposition='REPLIED', decision_source='STAFF',
  reply_at=q.replied, decided_at=q.replied
FROM (
  SELECT o.id,max(e.occurred_at) replied FROM public.opportunities o
  JOIN public.opportunity_outcomes e ON e.opportunity_id=o.id OR e.lead_id=o.promoted_lead_id
  WHERE e.stage='REPLIED' AND NOT e.is_test AND e.occurred_at >= o.outreach_sent_at GROUP BY o.id
) q WHERE q.id=t.opportunity_id;
INSERT INTO public.opportunity_outcomes(opportunity_id,stage,occurred_at,attribution)
SELECT t.opportunity_id,'CONTACTED',t.sent_at,'{"source":"outreach"}'
FROM public.outreach_threads t WHERE NOT EXISTS (
  SELECT 1 FROM public.opportunity_outcomes e WHERE e.opportunity_id=t.opportunity_id AND e.stage='CONTACTED' AND NOT e.is_test
);

-- Only recover untouched leads whose exact change timestamp is inside a successful
-- expiry job. Never assume an old LOST decision was automated solely from its age.
UPDATE public.leads l SET status='NO_RESPONSE'
FROM public.opportunities o JOIN public.outreach_threads t ON t.opportunity_id=o.id
WHERE o.promoted_lead_id=l.id AND l.status='LOST' AND l.lead_source='Outbound opportunity'
  AND l.funnel_stage='DISCOVERED' AND l.updated_at=l.status_changed_at
  AND l.status_changed_at >= t.sent_at + interval '14 days' AND t.reply_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM public.opportunity_outcomes e WHERE
    (e.opportunity_id=o.id OR e.lead_id=l.id) AND e.stage IN ('REPLIED','CALL','PROPOSAL','WON','LOST'))
  AND EXISTS (SELECT 1 FROM cron.job_run_details r JOIN cron.job j USING(jobid)
    WHERE j.jobname='c4-expire-stale-leads' AND r.status='succeeded'
      AND l.status_changed_at BETWEEN r.start_time AND r.end_time);

CREATE OR REPLACE FUNCTION public.expire_stale_leads()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE changed integer; followup integer;
BEGIN
  UPDATE leads l SET status='NO_RESPONSE'
  FROM opportunities o JOIN outreach_threads t ON t.opportunity_id=o.id
  WHERE l.id=o.promoted_lead_id AND l.status='NEW' AND l.lead_source='Outbound opportunity'
    AND t.sent_at <= now() - interval '14 days' AND t.reply_at IS NULL
    AND l.funnel_stage IN ('DISCOVERED','CONTACTED') AND o.archived_at IS NULL;
  GET DIAGNOSTICS followup=ROW_COUNT;
  UPDATE leads l SET status='LOST'
  WHERE l.status NOT IN ('WON','LOST','ACTIVE','COMPLETE','ARCHIVED','NO_RESPONSE')
    AND l.status_changed_at < now() - interval '14 days'
    AND l.lead_source IS DISTINCT FROM 'Outbound opportunity'
    AND NOT EXISTS (SELECT 1 FROM opportunities o WHERE o.promoted_lead_id=l.id AND o.outreach_sent_at IS NOT NULL);
  GET DIAGNOSTICS changed=ROW_COUNT;
  RETURN changed+followup;
END $$;

-- The only write path for reply decisions. Lock before deduplication and update all
-- linked records atomically. Only service-role code can supply mailbox evidence.
CREATE OR REPLACE FUNCTION public.apply_outreach_reply(
  _id uuid, _decision text, _source text, _event text, _received timestamptz, _thread text, _actor uuid
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t outreach_threads%ROWTYPE; lid uuid; next_state text; changed_at timestamptz; manual boolean := _source='STAFF';
BEGIN
  IF _decision NOT IN ('REPLIED','INTERESTED','NOT_INTERESTED','UNSUBSCRIBED')
    OR _source NOT IN ('STAFF','GMAIL','AI','RULE') OR _received IS NULL
    OR _received > clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'invalid reply'; END IF;
  SELECT * INTO t FROM outreach_threads WHERE opportunity_id=_id FOR UPDATE;
  IF NOT FOUND OR _received<t.sent_at THEN RAISE EXCEPTION 'no corresponding send'; END IF;
  INSERT INTO outreach_reply_events(event_key,opportunity_id,received_at,disposition,source,actor)
  VALUES(_event,_id,_received,_decision,_source,_actor) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _decision='UNSUBSCRIBED' THEN
    INSERT INTO outreach_opt_outs(recipient,opted_out_at) VALUES(t.recipient,_received) ON CONFLICT DO NOTHING;
    UPDATE opportunities SET outreach_send_error='Recipient opted out'
    WHERE lower(btrim(email))=t.recipient AND outreach_sent_at IS NULL
      AND outreach_status='READY_TO_SEND' AND NOT is_demo AND archived_at IS NULL AND promoted_lead_id IS NULL;
  ELSIF EXISTS(SELECT 1 FROM outreach_opt_outs WHERE recipient=t.recipient) THEN
    IF manual THEN RAISE EXCEPTION 'Recipient has opted out'; END IF;
    RETURN false;
  ELSIF t.decided_at IS NOT NULL AND _received<=t.decided_at AND NOT manual THEN
    RETURN false;
  END IF;
  -- An ambiguous later response must not erase an existing decision. Surface it for review.
  next_state := CASE WHEN NOT manual AND _decision<>'UNSUBSCRIBED' AND
    (t.decision_source='STAFF' OR (_decision='REPLIED' AND t.disposition IN ('INTERESTED','NOT_INTERESTED')))
    THEN t.disposition ELSE _decision END;
  UPDATE outreach_threads SET disposition=next_state, reply_at=greatest(reply_at,_received),
    decided_at=greatest(decided_at,_received), gmail_thread=coalesce(_thread,gmail_thread),
    needs_review=NOT manual AND (_decision='REPLIED' OR next_state<>_decision),
    decision_source=CASE WHEN next_state<>_decision OR (t.decision_source='STAFF' AND next_state=t.disposition)
      THEN t.decision_source ELSE _source END WHERE opportunity_id=_id;
  SELECT promoted_lead_id INTO lid FROM opportunities WHERE id=_id;
  IF NOT EXISTS (SELECT 1 FROM opportunity_outcomes WHERE opportunity_id=_id AND stage='REPLIED' AND NOT is_test) THEN
    INSERT INTO opportunity_outcomes(opportunity_id,lead_id,stage,occurred_at,attribution,recorded_by)
    VALUES(_id,lid,'REPLIED',_received,jsonb_build_object('source',_source),_actor);
  END IF;
  UPDATE opportunities SET funnel_stage='REPLIED', funnel_updated_at=_received
  WHERE id=_id AND funnel_stage IN ('DISCOVERED','ACTIONABLE','DRAFTED','APPROVED','CONTACTED');
  UPDATE leads SET funnel_stage='REPLIED', funnel_updated_at=_received,
    status=CASE WHEN next_state IN ('NOT_INTERESTED','UNSUBSCRIBED') THEN 'LOST' ELSE 'IN_CONVERSATION' END
  WHERE id=lid AND lead_source='Outbound opportunity'
    AND (status IN ('NEW','NO_RESPONSE') OR
      (status IN ('IN_CONVERSATION','LOST') AND status_changed_at=t.managed_lead_at))
    AND funnel_stage IN ('DISCOVERED','ACTIONABLE','DRAFTED','APPROVED','CONTACTED','REPLIED')
  RETURNING status_changed_at INTO changed_at;
  IF FOUND THEN UPDATE outreach_threads SET managed_lead_at=changed_at WHERE opportunity_id=_id; END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_outreach_reply(uuid,text,text,text,timestamptz,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_outreach_reply(uuid,text,text,text,timestamptz,text,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.review_outreach_reply(_id uuid, _decision text, _expected timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prior timestamptz;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff')) THEN RAISE EXCEPTION 'not allowed'; END IF;
  SELECT decided_at INTO prior FROM outreach_threads WHERE opportunity_id=_id FOR UPDATE;
  IF prior IS DISTINCT FROM _expected THEN RAISE EXCEPTION 'Reply changed. Refresh before reviewing.'; END IF;
  RETURN apply_outreach_reply(_id,_decision,'STAFF','staff:'||gen_random_uuid(),clock_timestamp(),NULL,auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.outreach_responses(_filter text, _search text, _page integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
  IF NOT (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff')) THEN RAISE EXCEPTION 'not allowed'; END IF;
  WITH matches AS (
    SELECT t.*,o.title,o.company,o.contact_name,o.promoted_lead_id AS lead_id,
      CASE WHEN x.recipient IS NOT NULL THEN 'UNSUBSCRIBED'
        WHEN t.disposition IS NOT NULL THEN t.disposition
        WHEN t.sent_at<=now()-interval '14 days' THEN 'NO_RESPONSE' ELSE 'SENT' END AS state
    FROM outreach_threads t JOIN opportunities o ON o.id=t.opportunity_id
    LEFT JOIN outreach_opt_outs x ON x.recipient=t.recipient
    WHERE NOT o.is_demo AND (coalesce(btrim(_search),'')='' OR
      strpos(lower(concat_ws(' ',t.recipient,t.subject,o.title,o.company,o.contact_name)),lower(btrim(_search)))>0)
  ), filtered AS (
    SELECT * FROM matches WHERE _filter='ALL' OR state=_filter OR (_filter='REVIEW' AND needs_review)
  ), page AS (
    SELECT * FROM filtered ORDER BY needs_review DESC,coalesce(reply_at,sent_at) DESC,opportunity_id
    OFFSET greatest(0,_page)*40 LIMIT 40
  )
  SELECT jsonb_build_object(
    'items',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY needs_review DESC,coalesce(reply_at,sent_at) DESC,opportunity_id) FROM page p),'[]'::jsonb),
    'total',(SELECT count(*) FROM filtered),
    'counts',(SELECT jsonb_object_agg(state,n) FROM (SELECT state,count(*) n FROM matches GROUP BY state) c),
    'review',(SELECT count(*) FROM matches WHERE needs_review),
    'pending',(SELECT count(*) FROM outreach_threads WHERE checked_at IS NULL),
    'inbox',(SELECT jsonb_build_object('last_success',last_success,'problem',problem,'busy',lease_until>now()) FROM outreach_inbox)
  ) INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.review_outreach_reply(uuid,text,timestamptz),public.outreach_responses(text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_outreach_reply(uuid,text,timestamptz),public.outreach_responses(text,text,integer) TO authenticated;

-- Reuse the existing scheduler credential. This function can only read replies.
CREATE OR REPLACE FUNCTION public.run_outreach_inbox()
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE tok text; request_id bigint;
BEGIN
  SELECT token INTO tok FROM internal_tokens WHERE name='acquisition_cron';
  IF tok IS NULL THEN RAISE EXCEPTION 'cron token missing'; END IF;
  SELECT net.http_post(
    url:='https://consultc4.com/functions/v1/sync-outreach-replies',
    headers:=jsonb_build_object('Content-Type','application/json','x-c4-cron-token',tok),
    body:='{}'::jsonb,timeout_milliseconds:=60000) INTO request_id;
  RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.run_outreach_inbox() FROM PUBLIC,anon,authenticated;
-- Enable only after the Cloudflare Worker has been verified (standalone schedule script).

-- Called immediately before delivery by the shared manual and scheduled sender.
CREATE OR REPLACE FUNCTION public.outreach_address_allowed(_recipient text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.opportunity_has_email(_recipient) AND NOT EXISTS (
    SELECT 1 FROM outreach_opt_outs WHERE recipient=lower(btrim(_recipient))
  ) AND NOT EXISTS (
    SELECT 1 FROM outreach_threads WHERE recipient=lower(btrim(_recipient))
  )
$$;
REVOKE ALL ON FUNCTION public.outreach_address_allowed(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.outreach_address_allowed(text) TO service_role;

-- Keep the existing Action package > Replied button in sync as well.
CREATE OR REPLACE FUNCTION public.track_manual_replied_outcome()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE oid uuid;
BEGIN
  SELECT t.opportunity_id INTO oid FROM outreach_threads t JOIN opportunities o ON o.id=t.opportunity_id
    WHERE (o.id=NEW.opportunity_id OR (NEW.opportunity_id IS NULL AND o.promoted_lead_id=NEW.lead_id))
      AND t.reply_at IS NULL AND t.sent_at<=NEW.occurred_at
      AND NOT EXISTS (SELECT 1 FROM outreach_opt_outs x WHERE x.recipient=t.recipient)
    ORDER BY t.sent_at DESC LIMIT 1;
  IF oid IS NOT NULL THEN
    PERFORM apply_outreach_reply(oid,'REPLIED','STAFF','outcome:'||NEW.id,NEW.occurred_at,NULL,auth.uid());
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER c4_capture_recorded_reply AFTER INSERT ON public.opportunity_outcomes
  FOR EACH ROW WHEN (NEW.stage='REPLIED' AND NOT NEW.is_test) EXECUTE FUNCTION public.track_manual_replied_outcome();
