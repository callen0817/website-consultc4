-- Track first spam coverage separately from the previous Inbox watermark.
ALTER TABLE public.outreach_threads ADD COLUMN spam_checked_at timestamptz;
CREATE TABLE public.outreach_spam_review(
 event_key text PRIMARY KEY CHECK(event_key ~ '^gmail:[a-zA-Z0-9_-]+$'),
 opportunity_id uuid NOT NULL REFERENCES public.outreach_threads(opportunity_id) ON DELETE CASCADE,
 gmail_thread text NOT NULL CHECK(gmail_thread ~ '^[a-zA-Z0-9_-]+$'),
 received_at timestamptz NOT NULL, reviewed_at timestamptz, reviewed_by uuid, decision text
);
ALTER TABLE public.outreach_spam_review ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.outreach_spam_review FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.outreach_spam_review TO service_role;

-- Record only metadata. A suspected reply in Spam cannot affect sales or send a message.
CREATE FUNCTION public.c4_queue_spam(_id uuid,_event text,_thread text,_received timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF _received>clock_timestamp()+interval '5 minutes' THEN RETURN false; END IF;
 PERFORM 1 FROM public.outreach_threads WHERE opportunity_id=_id AND sent_at<=_received FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT FROM public.outreach_reply_events WHERE event_key=_event) THEN RETURN false; END IF;
 INSERT INTO public.outreach_spam_review(event_key,opportunity_id,gmail_thread,received_at)
 VALUES(_event,_id,_thread,_received) ON CONFLICT DO NOTHING;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.c4_queue_spam(uuid,text,text,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.c4_queue_spam(uuid,text,text,timestamptz) TO service_role;

CREATE FUNCTION public.c4_spam_list() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT(public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff')) THEN RAISE EXCEPTION 'not allowed'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('key',s.event_key,'thread',s.gmail_thread,
   'received',s.received_at,'recipient',t.recipient,'subject',t.subject,'title',o.title,
   'decision',t.disposition,'expected',t.decided_at)
   ORDER BY s.received_at DESC) FROM public.outreach_spam_review s
   JOIN public.outreach_threads t ON t.opportunity_id=s.opportunity_id
   JOIN public.opportunities o ON o.id=t.opportunity_id
   WHERE s.reviewed_at IS NULL AND NOT EXISTS(SELECT FROM public.outreach_reply_events e WHERE e.event_key=s.event_key)),'[]'::jsonb);
END $$;
CREATE FUNCTION public.c4_decide_spam(_event text,_decision text,_expected timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.outreach_spam_review%ROWTYPE; prev timestamptz;
BEGIN
 IF NOT(public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff')) THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF _decision IS NULL OR _decision NOT IN ('DISMISS','REPLIED','INTERESTED','NOT_INTERESTED','UNSUBSCRIBED') THEN RAISE EXCEPTION 'invalid choice'; END IF;
 SELECT * INTO s FROM public.outreach_spam_review WHERE event_key=_event AND reviewed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Already reviewed'; END IF;
 SELECT decided_at INTO prev FROM public.outreach_threads WHERE opportunity_id=s.opportunity_id FOR UPDATE;
 IF prev IS DISTINCT FROM _expected OR EXISTS(SELECT FROM public.outreach_reply_events WHERE event_key=_event)
   THEN RAISE EXCEPTION 'Conversation changed. Refresh the list.'; END IF;
 IF _decision<>'DISMISS' THEN
   IF NOT public.apply_outreach_reply(s.opportunity_id,_decision,'STAFF',s.event_key,s.received_at,s.gmail_thread,auth.uid())
     THEN RAISE EXCEPTION 'Already processed'; END IF;
 END IF;
 UPDATE public.outreach_spam_review SET reviewed_at=now(),reviewed_by=auth.uid(),decision=_decision WHERE event_key=_event;
END $$;
REVOKE ALL ON FUNCTION public.c4_spam_list(),public.c4_decide_spam(text,text,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.c4_spam_list(),public.c4_decide_spam(text,text,timestamptz) TO authenticated;
