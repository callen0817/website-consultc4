-- Local disposable database only. No live accounts or email delivery.
BEGIN;
DO $tests$
DECLARE
 ownerid uuid:=gen_random_uuid(); tech uuid:=gen_random_uuid(); bim uuid:=gen_random_uuid(); otherid uuid:=gen_random_uuid();
 req uuid; otherreq uuid; oid uuid; lid uuid; a uuid; b uuid; prev timestamptz;
BEGIN
 IF has_function_privilege('authenticated','public.admin_set_role(uuid,public.app_role,boolean)','execute')
   OR has_function_privilege('anon','public.c4_my_work()','execute')
   OR has_function_privilege('authenticated','public.claim_access_notices()','execute')
   OR has_table_privilege('authenticated','public.project_assignments','select')
   OR has_table_privilege('authenticated','public.access_reviews','select')
   THEN RAISE EXCEPTION 'Overbroad grants'; END IF;
 INSERT INTO auth.users(id,email) VALUES(ownerid,'chris@consultc4.com'),(tech,'tech@example.org'),(bim,'model@example.org'),(otherid,'other@example.org');
 INSERT INTO user_roles(user_id,role) VALUES(ownerid,'admin') ON CONFLICT DO NOTHING;
 IF EXISTS(SELECT FROM access_reviews) THEN RAISE EXCEPTION 'Unverified request'; END IF;
 UPDATE auth.users SET email_confirmed_at=now() WHERE id IN (ownerid,tech,bim,otherid);
 IF (SELECT count(*) FROM claim_access_notices())<>3 OR EXISTS(SELECT FROM claim_access_notices()) THEN RAISE EXCEPTION 'Notice claim failed'; END IF;
 SELECT request_id INTO req FROM access_reviews WHERE user_id=tech;
 SELECT request_id INTO otherreq FROM access_reviews WHERE user_id=otherid;
 PERFORM set_config('test.uid',tech::text,true);
 PERFORM set_config('request.jwt.claim.sub',tech::text,true);
 IF c4_access_state()<>'pending' OR EXISTS(SELECT FROM user_roles WHERE user_id=tech) THEN RAISE EXCEPTION 'Unapproved grant'; END IF;
 BEGIN
   PERFORM c4_review_access(req,'admin','pending');
   RAISE EXCEPTION 'Self grant';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Only the C4 owner%' THEN RAISE; END IF; END;
 PERFORM set_config('test.uid',ownerid::text,true);
 PERFORM set_config('request.jwt.claim.sub',ownerid::text,true);
 IF jsonb_array_length(c4_access_list())<>4 THEN RAISE EXCEPTION 'Account list'; END IF;
 PERFORM c4_review_access(req,'scan_tech','pending');
 PERFORM c4_review_access((SELECT request_id FROM access_reviews WHERE user_id=bim),'bim_consultant','pending');
 PERFORM c4_review_access(otherreq,'deny','pending');
 IF EXISTS(SELECT FROM user_roles WHERE user_id=otherid) THEN RAISE EXCEPTION 'Denied role'; END IF;
 PERFORM c4_review_access(otherreq,'admin','denied');
 PERFORM set_config('test.uid',otherid::text,true);
 PERFORM set_config('request.jwt.claim.sub',otherid::text,true);
 BEGIN
   PERFORM c4_access_list();
   RAISE EXCEPTION 'Second admin can manage accounts';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Only the C4 owner%' THEN RAISE; END IF; END;
 PERFORM set_config('test.uid',ownerid::text,true);
 PERFORM set_config('request.jwt.claim.sub',ownerid::text,true);
 PERFORM c4_review_access(otherreq,'researcher','admin');
 INSERT INTO opportunities(title,kind,trigger,email,outreach_subject) VALUES('Sample','PROJECT','Renovation','contact@example.org','Scan') RETURNING id INTO oid;
 UPDATE opportunities SET outreach_sent_at=now()-interval '8 days',outreach_status='SENT' WHERE id=oid RETURNING promoted_lead_id INTO lid;
 IF NOT c4_queue_spam(oid,'gmail:test','thread',now()) OR c4_queue_spam(oid,'gmail:test','thread',now()) THEN RAISE EXCEPTION 'Spam dedupe'; END IF;
 IF jsonb_array_length(c4_spam_list())<>1 OR EXISTS(SELECT FROM outreach_reply_events WHERE opportunity_id=oid)
   OR EXISTS(SELECT FROM outreach_threads WHERE opportunity_id=oid AND disposition IS NOT NULL) THEN RAISE EXCEPTION 'Spam changed a record'; END IF;
 PERFORM c4_decide_spam('gmail:test','DISMISS',NULL);
 IF c4_spam_list()<>'[]'::jsonb OR EXISTS(SELECT FROM outreach_reply_events WHERE opportunity_id=oid) THEN RAISE EXCEPTION 'Dismiss failed'; END IF;
 PERFORM c4_queue_spam(oid,'gmail:test2','thread',now());
 PERFORM c4_decide_spam('gmail:test2','INTERESTED',NULL);
 IF NOT EXISTS(SELECT FROM outreach_threads WHERE opportunity_id=oid AND disposition='INTERESTED') THEN RAISE EXCEPTION 'Manual decision missing'; END IF;
 BEGIN
   PERFORM c4_assign_work(lid,tech,'scan_tech','Scan',NULL,NULL);
   RAISE EXCEPTION 'Premature assignment';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Project must be won%' THEN RAISE; END IF; END;
 UPDATE leads SET status='WON' WHERE id=lid;
 BEGIN
   PERFORM c4_assign_work(lid,otherid,'scan_tech','Scan',NULL,NULL);
   RAISE EXCEPTION 'Researcher assigned to project';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Select an approved%' THEN RAISE; END IF; END;
 a:=c4_assign_work(lid,tech,'scan_tech','Scan the workshop',current_date,NULL);
 b:=c4_assign_work(lid,bim,'bim_consultant','Build the model',NULL,NULL);
 IF jsonb_array_length(c4_project_team(lid)->'jobs')<>2 THEN RAISE EXCEPTION 'Team view'; END IF;
 PERFORM set_config('test.uid',tech::text,true);
 PERFORM set_config('request.jwt.claim.sub',tech::text,true);
 IF jsonb_array_length(c4_my_work())<>1 OR (c4_my_work()->0->>'id')::uuid<>a OR (c4_my_work()->0) ?| ARRAY['email','estimate_low','member','assigned_by','phone','lead_id'] THEN RAISE EXCEPTION 'Project isolation'; END IF;
 BEGIN
   PERFORM c4_spam_list();
   RAISE EXCEPTION 'Mailbox access';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'not allowed' THEN RAISE; END IF; END;
 SELECT changed_at INTO prev FROM project_assignments WHERE id=b;
 BEGIN
   PERFORM c4_update_work(b,'Done','',prev);
   RAISE EXCEPTION 'Cross-user change';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Assignment changed%' THEN RAISE; END IF; END;
 SELECT changed_at INTO prev FROM project_assignments WHERE id=a;
 PERFORM c4_update_work(a,'In progress','On site',prev);
 IF c4_my_work()->0->>'progress_note'<>'On site' THEN RAISE EXCEPTION 'Progress missing'; END IF;
 UPDATE leads SET status='ACTIVE' WHERE id=lid;
 IF jsonb_array_length(c4_my_work())<>1 THEN RAISE EXCEPTION 'Active job hidden'; END IF;
 PERFORM set_config('test.uid',ownerid::text,true);
 PERFORM set_config('request.jwt.claim.sub',ownerid::text,true);
 PERFORM c4_review_access(req,'revoke','scan_tech');
 PERFORM c4_review_access(req,'scan_tech','revoked');
 IF EXISTS(SELECT FROM project_assignments WHERE id=a AND ended_at IS NULL) THEN RAISE EXCEPTION 'Reopened old assignment'; END IF;
 a:=c4_assign_work(lid,tech,'scan_tech','Return',NULL,NULL);
 PERFORM c4_unassign(a);
 IF EXISTS(SELECT FROM project_assignments WHERE id=a AND ended_at IS NULL) THEN RAISE EXCEPTION 'Unassign failed'; END IF;
 UPDATE leads SET status='COMPLETE' WHERE id=lid;
 IF EXISTS(SELECT FROM project_assignments WHERE lead_id=lid AND ended_at IS NULL) THEN RAISE EXCEPTION 'Closed project visible'; END IF;
 UPDATE auth.users SET email='replacement@example.org' WHERE id=tech;
 IF EXISTS(SELECT FROM user_roles WHERE user_id=tech) OR NOT EXISTS(SELECT FROM access_reviews WHERE user_id=tech AND request_id<>req AND decision='pending') THEN RAISE EXCEPTION 'Changed email kept access'; END IF;
END $tests$;
ROLLBACK;
