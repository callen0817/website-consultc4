-- Disposable database only. No network or mailbox required.
BEGIN;
DO $tests$
DECLARE
  oid uuid; lid uuid; latest timestamptz; hist jsonb;
  staff uuid:=gen_random_uuid(); researcher uuid:=gen_random_uuid();
BEGIN
  INSERT INTO user_roles(user_id,role) VALUES(staff,'staff'),(researcher,'researcher');
  PERFORM set_config('request.jwt.claim.sub',staff::text,true);
  PERFORM set_config('test.uid',staff::text,true);
  INSERT INTO opportunities(title,kind,trigger,email,outreach_subject)
  VALUES('Review test','PROJECT','General renovation','sales@example.org','Project A') RETURNING id INTO oid;
  IF NOT outreach_address_allowed('sales@example.org') THEN RAISE EXCEPTION 'Fresh recipient blocked'; END IF;
  UPDATE opportunities SET outreach_sent_at=now()-interval '18 days',outreach_status='SENT' WHERE id=oid
    RETURNING promoted_lead_id INTO lid;
  IF lid IS NULL OR NOT EXISTS(SELECT 1 FROM outreach_threads WHERE opportunity_id=oid) THEN RAISE EXCEPTION 'Send not tracked'; END IF;
  UPDATE opportunities SET email='changed@example.org' WHERE id=oid;
  IF outreach_address_allowed(' Sales@example.org ') THEN RAISE EXCEPTION 'Lost recipient snapshot'; END IF;
  PERFORM expire_stale_leads();
  IF (SELECT status FROM leads WHERE id=lid)<>'NO_RESPONSE' THEN RAISE EXCEPTION 'Premature loss'; END IF;
  hist:=outreach_responses('NO_RESPONSE','sales@example.org',0);
  IF (hist->>'total')::int<>1 THEN RAISE EXCEPTION 'Missing follow-up'; END IF;
  PERFORM apply_outreach_reply(oid,'REPLIED','GMAIL','gmail:a',now()-interval '1 day','first',NULL);
  IF NOT (SELECT needs_review FROM outreach_threads WHERE opportunity_id=oid) THEN RAISE EXCEPTION 'No review prompt'; END IF;
  IF apply_outreach_reply(oid,'REPLIED','GMAIL','gmail:a',now(),'first',NULL) THEN RAISE EXCEPTION 'Duplicate'; END IF;
  PERFORM apply_outreach_reply(oid,'INTERESTED','AI','gmail:b',now()-interval '1 hour','first',NULL);
  PERFORM apply_outreach_reply(oid,'NOT_INTERESTED','RULE','gmail:old',now()-interval '2 days','first',NULL);
  IF (SELECT disposition FROM outreach_threads WHERE opportunity_id=oid)<>'INTERESTED' OR
    (SELECT status FROM leads WHERE id=lid)<>'IN_CONVERSATION' OR
    (SELECT outreach_status FROM opportunities WHERE id=oid)<>'SENT' THEN RAISE EXCEPTION 'Late reply or audit problem'; END IF;
  SELECT decided_at INTO latest FROM outreach_threads WHERE opportunity_id=oid;
  PERFORM review_outreach_reply(oid,'NOT_INTERESTED',latest);
  PERFORM apply_outreach_reply(oid,'INTERESTED','AI','gmail:c',clock_timestamp(),'second',NULL);
  IF NOT EXISTS(SELECT 1 FROM outreach_threads WHERE opportunity_id=oid AND disposition='NOT_INTERESTED' AND needs_review) THEN
    RAISE EXCEPTION 'Staff decision overwritten'; END IF;
  IF EXISTS(SELECT 1 FROM outreach_opt_outs WHERE recipient='sales@example.org') THEN RAISE EXCEPTION 'Decline became opt-out'; END IF;
  BEGIN
    PERFORM review_outreach_reply(oid,'INTERESTED',latest);
    RAISE EXCEPTION 'Stale update accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Reply changed%' THEN RAISE; END IF; END;
  UPDATE leads SET status='WON' WHERE id=lid;
  PERFORM apply_outreach_reply(oid,'UNSUBSCRIBED','RULE','gmail:opt',now()-interval '4 days','first',NULL);
  IF NOT EXISTS(SELECT 1 FROM outreach_opt_outs WHERE recipient='sales@example.org') OR
    (SELECT status FROM leads WHERE id=lid)<>'WON' THEN RAISE EXCEPTION 'Opt-out/closed lead failure'; END IF;
  IF (SELECT count(*) FROM opportunity_outcomes WHERE stage='REPLIED' AND opportunity_id=oid)<>1 THEN RAISE EXCEPTION 'Double reply count'; END IF;
  DELETE FROM outreach_threads WHERE opportunity_id=oid;
  IF outreach_address_allowed('SALES@example.org') THEN RAISE EXCEPTION 'Opt-out lost after deletion'; END IF;
  INSERT INTO opportunities(title,kind,trigger,email,outreach_subject)
    VALUES('Second send','PROJECT','General renovation','team@example.org','Project B') RETURNING id INTO oid;
  UPDATE opportunities SET outreach_sent_at=now()-interval '1 day',outreach_status='SENT' WHERE id=oid RETURNING promoted_lead_id INTO lid;
  INSERT INTO opportunity_outcomes(lead_id,stage) VALUES(lid,'REPLIED');
  IF NOT EXISTS(SELECT 1 FROM outreach_threads WHERE opportunity_id=oid AND disposition='REPLIED' AND decision_source='STAFF')
    THEN RAISE EXCEPTION 'Manual outcome missed'; END IF;
  PERFORM set_config('request.jwt.claim.sub',researcher::text,true);
  PERFORM set_config('test.uid',researcher::text,true);
  BEGIN
    PERFORM outreach_responses('ALL','',0);
    RAISE EXCEPTION 'Researcher can see replies';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'not allowed' THEN RAISE; END IF; END;
  IF has_function_privilege('authenticated','public.apply_outreach_reply(uuid,text,text,text,timestamptz,text,uuid)','EXECUTE')
    OR has_table_privilege('authenticated','public.outreach_threads','SELECT') OR has_table_privilege('anon','public.outreach_opt_outs','SELECT')
    THEN RAISE EXCEPTION 'Excessive privileges'; END IF;
END $tests$;
ROLLBACK;
