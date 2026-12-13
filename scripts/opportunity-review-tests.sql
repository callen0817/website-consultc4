-- Run after migration 0033 on a disposable database as a migration owner.
-- All fixtures roll back, including audit entries. No external calls.
BEGIN;
DO $tests$
DECLARE
  example record;
  job uuid;
  c uuid;
  row_after public.opportunities%ROWTYPE;
  v text;
BEGIN
  FOR example IN SELECT * FROM (VALUES
    ('Interior renovation', 'APPROVED'),
    ('Single apartment remodel', 'APPROVED'),
    ('REMODELING/REPAIRS — PROFESSIONAL OFFICE / BANK', 'APPROVED'),
    ('Rear enlargement to existing apartment building', 'APPROVED'),
    ('Convert four dwelling units to three units', 'APPROVED'),
    ('Interior renovation with no structural alterations', 'APPROVED'),
    ('Vertical enlargement of existing dwelling', 'APPROVED'),
    ('Laser scan of existing glass facade', 'APPROVED'),
    ('Building permit for complete interior renovation including HVAC and glass', 'APPROVED'),
    ('Tenant fit-out including new partitions and plumbing', 'APPROVED'),
    ('Convert existing warehouse to apartments', 'APPROVED'),
    ('Laser scanning of mechanical rooms', 'APPROVED'),
    ('Matterport and scan-to-BIM', 'APPROVED'),
    ('Existing conditions survey for MEP coordination', 'APPROVED'),
    ('Undefined', 'NOT_INTERESTED'),
    ('BUILDING', 'NOT_INTERESTED'),
    ('Permit', 'NOT_INTERESTED'),
    ('Building permit', 'NOT_INTERESTED'),
    ('NB', 'NOT_INTERESTED'),
    ('Proposed new 2-family 2-story house', 'NOT_INTERESTED'),
    ('A2', 'NOT_INTERESTED'),
    ('ALT-1', 'NOT_INTERESTED'),
    ('Alteration type 2', 'NOT_INTERESTED'),
    ('MEP only for building renovation', 'NOT_INTERESTED'),
    ('Mechanical renovation', 'NOT_INTERESTED'),
    ('Plumbing work for office renovation', 'NOT_INTERESTED'),
    ('Replace storefront glass', 'NOT_INTERESTED'),
    ('Sidewalk repairs', 'NOT_INTERESTED'),
    ('Residential roof replacement', 'NOT_INTERESTED'),
    ('Permit renewal', 'NOT_INTERESTED'),
    ('No interior renovation', NULL),
    ('Warehouse feasibility study', NULL),
    ('', NULL)
  ) AS cases(scope, expected)
  LOOP
    v := public.c4_scan_decision(example.scope);
    IF v IS DISTINCT FROM example.expected THEN
      RAISE EXCEPTION 'Scope "%" returned %, expected %', example.scope, v, example.expected;
    END IF;
  END LOOP;
  INSERT INTO public.opportunities(title,kind,trigger,is_demo)
    VALUES ('Workflow fixture','PROJECT','Interior renovation',false) RETURNING * INTO row_after;
  job := row_after.id;
  IF row_after.outreach_status <> 'APPROVED' OR row_after.outreach_approved_at IS NOT NULL THEN
    RAISE EXCEPTION 'Automatic review must never authorize delivery'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.opportunity_status_history WHERE opportunity_id=job AND change_source='SCAN_RULES') THEN
    RAISE EXCEPTION 'Missing rule audit'; END IF;
  UPDATE public.opportunities SET phone = '555-0101', email = 'not-an-address' WHERE id=job RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'APPROVED' THEN RAISE EXCEPTION 'Invalid email or phone advanced status'; END IF;
  UPDATE public.opportunities SET email = ' Staff@C4.Example ', contact_approved_at = now() WHERE id=job RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'READY_TO_SEND' OR row_after.email <> 'staff@c4.example'
    OR row_after.outreach_approved_at IS NOT NULL THEN RAISE EXCEPTION 'Email did not advance safely'; END IF;
  UPDATE public.opportunities SET email = 'new@c4.example' WHERE id=job RETURNING * INTO row_after;
  IF row_after.contact_approved_at IS NOT NULL THEN RAISE EXCEPTION 'Approval leaked to another email'; END IF;
  UPDATE public.opportunities SET email = NULL WHERE id=job RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'APPROVED' THEN RAISE EXCEPTION 'Missing email did not reopen research'; END IF;
  INSERT INTO public.contact_candidates(opportunity_id,email,result_state)
    VALUES (job,'pending@c4.example','CATCH_ALL_OR_RISKY') RETURNING id INTO c;
  IF public.attach_opportunity_contact(c) THEN RAISE EXCEPTION 'Risky candidate accepted'; END IF;
  INSERT INTO public.contact_candidates(opportunity_id,email,result_state)
    VALUES (job,'contact@c4.example','PUBLIC_VERIFIED') RETURNING id INTO c;
  IF NOT public.attach_opportunity_contact(c) THEN RAISE EXCEPTION 'Valid contact not attached'; END IF;
  IF public.attach_opportunity_contact(c) THEN RAISE EXCEPTION 'Candidate used twice'; END IF;
  SELECT * INTO row_after FROM public.opportunities WHERE id=job;
  IF row_after.outreach_status <> 'READY_TO_SEND' OR row_after.contact_candidate_id IS DISTINCT FROM c
    OR row_after.contact_approved_at IS NULL OR row_after.outreach_approved_at IS NOT NULL
    THEN RAISE EXCEPTION 'Wrong automatic contact state'; END IF;
  UPDATE public.contact_candidates SET review_status = 'WRONG_PERSON' WHERE id = c;
  SELECT * INTO row_after FROM public.opportunities WHERE id=job;
  IF row_after.outreach_status <> 'APPROVED' OR row_after.email IS NOT NULL OR row_after.contact_approved_at IS NOT NULL
    THEN RAISE EXCEPTION 'Withdrawn recipient still attached'; END IF;
  UPDATE public.opportunities SET outreach_status = 'NOT_INTERESTED', status_change_source='SINGLE_ACTION' WHERE id=job;
  UPDATE public.opportunities SET trigger='Full remodel', outreach_status='NOT_RESEARCHED', email='other@c4.example'
    WHERE id=job RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'NOT_INTERESTED' THEN RAISE EXCEPTION 'Overwrote rejection'; END IF;
  UPDATE public.opportunities SET outreach_status='APPROVED', status_change_source='SINGLE_ACTION', outreach_approved_at=now()
    WHERE id=job RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'READY_TO_SEND' THEN RAISE EXCEPTION 'Contact before approval failed'; END IF;
  UPDATE public.opportunities SET outreach_status='NOT_RESEARCHED', status_change_source='BATCH_ACTION'
    WHERE id=job RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'NOT_RESEARCHED' OR row_after.outreach_approved_at IS NOT NULL
    THEN RAISE EXCEPTION 'Clear decision failed'; END IF;
  UPDATE public.opportunities SET outreach_status='SENT' WHERE id=job;
  UPDATE public.opportunities SET trigger='Glass replacement', email=NULL, outreach_status='NOT_RESEARCHED' WHERE id=job RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'SENT' THEN RAISE EXCEPTION 'Changed sent project'; END IF;
  INSERT INTO public.opportunities(title,kind,trigger,is_demo,email)
    VALUES ('Preexisting address','PROJECT','Design study',false,'found@c4.example') RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'NOT_RESEARCHED' THEN RAISE EXCEPTION 'Email approved undecided project'; END IF;
  UPDATE public.opportunities SET trigger='General remodel' WHERE id=row_after.id RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'READY_TO_SEND' OR row_after.contact_approved_at IS NOT NULL
    OR row_after.outreach_approved_at IS NOT NULL THEN RAISE EXCEPTION 'Import bypassed approval'; END IF;
  INSERT INTO public.opportunities(title,kind,trigger,is_demo)
    VALUES ('Account','ACCOUNT','Interior renovation',false) RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'NOT_RESEARCHED' THEN RAISE EXCEPTION 'Auto-approved an account'; END IF;
  INSERT INTO public.opportunities(title,kind,trigger,is_demo)
    VALUES ('Demo','PROJECT','Interior renovation',true) RETURNING * INTO row_after;
  IF row_after.outreach_status <> 'NOT_RESEARCHED' THEN RAISE EXCEPTION 'Auto-approved a demo'; END IF;
END $tests$;
ROLLBACK;
