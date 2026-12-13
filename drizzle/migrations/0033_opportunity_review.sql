-- Keep the existing status codes for API compatibility. NOT_RESEARCHED means no
-- decision. READY_TO_SEND is derived, never an independent project decision.
CREATE OR REPLACE FUNCTION public.opportunity_has_email(address text)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT coalesce(length(btrim(address)) <= 254
    AND btrim(address) ~* '^[a-z0-9_%+''-]+(\.[a-z0-9_%+''-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,63}$'
    AND btrim(address) !~* '^(no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer-daemon)@', false)
$$;

-- Evaluate the actual work description, never the property address, applicant,
-- estimated price, or C4's own generated service recommendations.
CREATE OR REPLACE FUNCTION public.c4_scan_decision(scope text)
RETURNS text LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
DECLARE
  s text := btrim(regexp_replace(lower(coalesce(scope,'')), '[^a-z0-9]+', ' ', 'g'));
  trade text := '(mep|m e p|mechanical|electrical|plumbing|hvac|ductwork|boiler|chiller|sprinklers?|fire alarm|fire protection|glass|glazing|windows?|doors?|side ?walks?|curbs?|paving|roofing|roof|reroof|elevators?|escalators?|scaffolding|fencing|fence|signage|solar panels?|water heater|sewer|driveway|generator|gas piping|lighting)';
BEGIN
  IF s = '' THEN RETURN NULL; END IF;
  IF s ~ '^(undefined|null|n a|na|none|unknown|nb|a[123]|alt co|alteration co|see (comments|plans|notes|attached)|no work|no description|((general|residential|commercial|building|construction|permit|application|work|alterations?|type|new|bldg|alt|[0-9]+) ?)+|[a-z]{1,5} ?[0-9]+( (alt|co|alteration|permit|[0-9]+))?)$'
     OR s ~ '^(permit (renewal|extension|revision)|renewal of permit|reissue permit|application withdrawn|cancelled permit)\M'
    THEN RETURN 'NOT_INTERESTED'; END IF;
  s := regexp_replace(s, '\m(no|without) (interior |building |structural )?(renovations?|remodeling|remodel|laser scanning|alterations?)\M', '', 'g');
  IF s ~ '\m(matterport|li ?dar|laser scan(s|ning)?|3d scan(s|ning)?|reality capture|scan to (bim|cad|revit)|point cloud(s)?|as built (surveys?|plans?|drawings?|models?|documentation)|existing conditions (surveys?|documentation|models?|drawings?))\M'
    THEN RETURN 'APPROVED'; END IF;
  -- A trade subpermit can mention the parent renovation without covering it.
  IF s ~ ('\m' || trade || ' (work |permit |scope )?only\M')
     OR s ~ ('^' || trade || ' (work |permit |filing |system )?(for |associated with |renovation|remodel)')
     OR s ~ ('\m(renovations?|remodel(ing)?) (of |to )(the )?(existing )?' || trade || '\M')
    THEN RETURN 'NOT_INTERESTED'; END IF;
  -- Reuse, apartment combinations and extensions require existing conditions.
  IF s ~ '\m(adaptive reuse|change of (use|occupancy)|conversion (of|to|from)|tenant (improvements?|finish|build ?out)|fit ?outs?|build ?outs?)\M'
     OR s ~ '\m(convert(ed|ing)?|conversion|combin(e|ing))\M.{0,95}\m(famil(y|ies)|dwellings?|units?|offices?|warehouses?|retail|apartments?|commercial|residential|garage|basement|adu|condos?|hotel)\M'
     OR s ~ '\m(vertical|horizontal|rear|front|side|second (story|floor)) (addition|extension|enlargement)\M'
     OR s ~ '\m(enlarge(ment)?|extension|addition) (of |to |at )?(an? |the )?(existing|rear|front|building|residence|dwelling|home)\M'
     OR s ~ '\malteration\M.{0,60}\m(story|stories)\M.{0,25}\mto\M.{0,35}\m(story|stories)\M'
     OR s ~ '\m(interior alterations?|gut rehab|structural (retrofit|alterations?)|building expansion|new kitchen and bathroom)\M'
     OR s ~ '\m(reconfigur(e|ing|ation) (of )?(the )?(existing )?(interior|layout|office|floor|space|partitions?)|new (interior )?partitions?|partition walls?)\M'
     OR s ~ '\m(renovat(e|ed|ing|ions?)|remodel(s|ing|ling|ed|led)?|refurbish(ment|ing)?|rehabilitation)\M'
    THEN RETURN 'APPROVED'; END IF;
  IF s ~ ('\m' || trade || '\M')
     OR s ~ '\mnew\M.{0,50}\m(townhome|dwelling|house|residential building|commercial building|condominium building)\M'
     OR s ~ '\m(new construction|new building|ground up|demolition only|paint(ing)? only|permit only|certificate of occupancy only|inspection only)\M'
    THEN RETURN 'NOT_INTERESTED'; END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.apply_opportunity_review()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  undecided constant text[] := ARRAY['NOT_RESEARCHED','RESEARCHED','CONTACT_FOUND','DRAFT_READY','NEEDS_REVIEW'];
  decision text;
  evaluate_scope boolean := TG_OP = 'INSERT';
  usable boolean := public.opportunity_has_email(NEW.email);
BEGIN
  IF TG_OP = 'UPDATE' AND (OLD.outreach_sent_at IS NOT NULL OR OLD.promoted_lead_id IS NOT NULL
     OR OLD.outreach_status IN ('SENT','REPLIED','INTERESTED','FOLLOW_UP','CONVERTED')) THEN
    IF NEW.outreach_status = ANY(undecided) OR NEW.outreach_status IN ('APPROVED','READY_TO_SEND','NOT_INTERESTED') THEN
      NEW.outreach_status := OLD.outreach_status;
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.is_demo OR NEW.archived_at IS NOT NULL OR NEW.outreach_sent_at IS NOT NULL
     OR NEW.promoted_lead_id IS NOT NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    -- Legacy ingestion and draft builders must never undo an actual decision.
    IF NEW.outreach_status = ANY(undecided) AND NOT (OLD.outreach_status = ANY(undecided))
       AND coalesce(NEW.status_change_source,'') NOT IN ('SINGLE_ACTION','BATCH_ACTION') THEN
      NEW.outreach_status := OLD.outreach_status;
    END IF;
    evaluate_scope := OLD.outreach_status = ANY(undecided) AND
      (NEW.trigger IS DISTINCT FROM OLD.trigger OR NEW.detail IS DISTINCT FROM OLD.detail
       OR coalesce(NEW.status_change_source,'') = 'SCAN_RULES');
    IF lower(btrim(NEW.email)) IS DISTINCT FROM lower(btrim(OLD.email)) THEN
      -- A different recipient never inherits an earlier contact approval.
      IF NEW.contact_approved_at IS NOT DISTINCT FROM OLD.contact_approved_at THEN NEW.contact_approved_at := NULL; END IF;
      IF NEW.contact_candidate_id IS NOT DISTINCT FROM OLD.contact_candidate_id THEN NEW.contact_candidate_id := NULL; END IF;
      NEW.outreach_send_error := NULL;
    END IF;
  END IF;
  IF usable THEN NEW.email := lower(btrim(NEW.email));
  ELSE
    NEW.email := nullif(btrim(NEW.email),'');
    NEW.contact_approved_at := NULL;
    NEW.contact_candidate_id := NULL;
  END IF;
  IF NEW.outreach_status = ANY(undecided) THEN
    NEW.outreach_status := 'NOT_RESEARCHED';
    IF evaluate_scope AND NEW.kind = 'PROJECT' THEN
      decision := public.c4_scan_decision(coalesce(nullif(btrim(NEW.trigger),''), nullif(btrim(NEW.detail),''),
        CASE WHEN NEW.permit_type IS NOT NULL THEN NEW.permit_type
             WHEN NEW.title IS DISTINCT FROM NEW.address AND NEW.title IS DISTINCT FROM NEW.company THEN NEW.title END));
      IF decision IS NOT NULL THEN
        NEW.outreach_status := decision;
        IF TG_OP = 'UPDATE' THEN
          NEW.status_change_source := 'SCAN_RULES';
          NEW.status_change_reason := CASE WHEN decision = 'APPROVED' THEN 'Scan or renovation scope'
            ELSE 'Generic filing or low-fit work' END;
        END IF;
      END IF;
    END IF;
    -- An automatic project decision is never authorization to send email.
    NEW.outreach_approved_at := NULL;
  END IF;
  IF NEW.outreach_status = 'NOT_INTERESTED' THEN NEW.outreach_approved_at := NULL; END IF;
  IF NEW.outreach_status IN ('APPROVED','READY_TO_SEND') THEN
    NEW.outreach_status := CASE WHEN usable THEN 'READY_TO_SEND' ELSE 'APPROVED' END;
    IF TG_OP = 'UPDATE' AND OLD.outreach_status IN ('APPROVED','READY_TO_SEND')
       AND NEW.outreach_status <> OLD.outreach_status AND NEW.status_change_source IS NULL THEN
      NEW.status_change_source := 'CONTACT';
      NEW.status_change_reason := CASE WHEN usable THEN 'Business email available' ELSE 'Business email needed' END;
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- Alphabetical order puts the decision before t_opportunities_status_history.
CREATE TRIGGER c4_opportunity_review BEFORE INSERT OR UPDATE OF outreach_status, email, trigger, detail, contact_approved_at
ON public.opportunities FOR EACH ROW EXECUTE FUNCTION public.apply_opportunity_review();

-- The existing update audit cannot reference a new row before its FK exists.
CREATE OR REPLACE FUNCTION public.log_initial_scan_decision()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.opportunity_status_history(opportunity_id, previous_status, new_status, change_source, reason)
  VALUES (NEW.id, NULL, NEW.outreach_status, 'SCAN_RULES',
    CASE WHEN NEW.outreach_status = 'NOT_INTERESTED' THEN 'Generic filing or low-fit work'
      ELSE 'Scan or renovation scope' END);
  RETURN NEW;
END $$;
CREATE TRIGGER c4_initial_scan_decision AFTER INSERT ON public.opportunities
  FOR EACH ROW WHEN (NEW.outreach_status IN ('APPROVED','READY_TO_SEND','NOT_INTERESTED')
    AND NEW.outreach_approved_at IS NULL AND NEW.archived_at IS NULL AND NEW.outreach_sent_at IS NULL AND NEW.kind = 'PROJECT' AND NOT NEW.is_demo)
  EXECUTE FUNCTION public.log_initial_scan_decision();

-- Reconcile existing approvals without granting permission to send, touching
-- active outreach, or re-evaluating prior approvals and rejections.
UPDATE public.opportunities SET outreach_status = outreach_status,
  status_change_source = 'CONTACT', status_change_reason = 'Reconciled project approval with available email'
WHERE NOT is_demo AND archived_at IS NULL AND outreach_sent_at IS NULL AND promoted_lead_id IS NULL
  AND outreach_status IN ('APPROVED','READY_TO_SEND')
  AND ((outreach_status = 'READY_TO_SEND') <> public.opportunity_has_email(email)
    OR (contact_approved_at IS NOT NULL AND NOT public.opportunity_has_email(email))
    OR email IS DISTINCT FROM nullif(lower(btrim(email)),''));
UPDATE public.opportunities SET outreach_status = 'NOT_RESEARCHED', status_change_source = 'SCAN_RULES',
  status_change_reason = 'Consolidated undecided records'
WHERE NOT is_demo AND archived_at IS NULL AND outreach_sent_at IS NULL AND promoted_lead_id IS NULL
  AND outreach_status IN ('NOT_RESEARCHED','RESEARCHED','CONTACT_FOUND','DRAFT_READY','NEEDS_REVIEW');

-- Keep the same RPC signatures, restricted fields and role checks.
CREATE OR REPLACE FUNCTION public.researcher_list()
RETURNS TABLE(id uuid, title text, company text, address text, city text, state text, trigger text, recommended_service text, priority text, has_email boolean, contact_name text, manual_research_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'researcher') OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'not allowed'; END IF;
  RETURN QUERY SELECT o.id, o.title, o.company, o.address, o.city, o.state, o.trigger, o.recommended_service, o.priority,
    public.opportunity_has_email(o.email), o.contact_name, o.manual_research_at
  FROM opportunities o
  WHERE o.outreach_status IN ('APPROVED','READY_TO_SEND') AND o.archived_at IS NULL AND o.promoted_lead_id IS NULL AND NOT o.is_demo AND o.outreach_sent_at IS NULL
  ORDER BY public.opportunity_has_email(o.email), CASE o.priority WHEN 'HIGH' THEN 0 WHEN 'MEDIUM' THEN 1 ELSE 2 END, o.created_at DESC, o.id;
END $$;

CREATE OR REPLACE FUNCTION public.researcher_get(_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r jsonb;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'researcher') OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'not allowed'; END IF;
  SELECT jsonb_build_object(
    'id', o.id, 'title', o.title, 'company', o.company, 'website', o.website, 'property_name', o.property_name,
    'address', o.address, 'city', o.city, 'state', o.state, 'trigger', o.trigger, 'trigger_date', o.trigger_date,
    'source', o.source, 'source_url', o.source_url, 'recommended_service', o.recommended_service,
    'contact_name', o.contact_name, 'contact_title', o.contact_title, 'email', o.email, 'phone', o.phone,
    'manual_research_at', o.manual_research_at,
    'participants', coalesce((SELECT jsonb_agg(jsonb_build_object('role', p.role, 'name', p.name)) FROM (
        SELECT to_jsonb(pp)->>'role' role, coalesce(to_jsonb(pp)->>'name', to_jsonb(pp)->>'organization_name', to_jsonb(pp)->>'person_name') name
        FROM opportunity_participants pp WHERE pp.opportunity_id = o.id LIMIT 30) p), '[]'::jsonb))
  INTO r FROM opportunities o
  WHERE o.id = _id AND o.outreach_status IN ('APPROVED','READY_TO_SEND') AND o.archived_at IS NULL AND o.promoted_lead_id IS NULL AND NOT o.is_demo AND o.outreach_sent_at IS NULL;
  IF r IS NULL THEN RAISE EXCEPTION 'not found'; END IF;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.researcher_submit_contact(_id uuid, _name text, _title text, _email text, _phone text, _source_url text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'researcher') OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF nullif(btrim(_email),'') IS NOT NULL AND NOT public.opportunity_has_email(_email) THEN RAISE EXCEPTION 'invalid email'; END IF;
  IF length(coalesce(_name,'')) > 200 OR length(coalesce(_title,'')) > 200 OR length(coalesce(_phone,'')) > 50 OR length(coalesce(_source_url,'')) > 1000 THEN RAISE EXCEPTION 'too long'; END IF;
  UPDATE opportunities SET
    contact_name = coalesce(nullif(btrim(_name),''), contact_name),
    contact_title = coalesce(nullif(btrim(_title),''), contact_title),
    email = coalesce(nullif(lower(btrim(_email)),''), email),
    phone = coalesce(nullif(btrim(_phone),''), phone),
    contact_source = coalesce('Manual research: ' || nullif(btrim(_source_url),''), CASE WHEN nullif(btrim(_email),'') IS NULL THEN contact_source END, 'Manual research'),
    contact_confidence = CASE WHEN nullif(btrim(_email),'') IS NOT NULL THEN 'MANUAL' ELSE contact_confidence END,
    contact_approved_at = CASE WHEN nullif(btrim(_email),'') IS NOT NULL THEN clock_timestamp() ELSE contact_approved_at END,
    manual_research_by = auth.uid(), manual_research_at = now()
  WHERE id = _id AND outreach_status IN ('APPROVED','READY_TO_SEND') AND archived_at IS NULL AND promoted_lead_id IS NULL AND NOT is_demo AND outreach_sent_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.researcher_list() FROM public, anon;
REVOKE ALL ON FUNCTION public.researcher_get(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.researcher_submit_contact(uuid, text, text, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.researcher_list() TO authenticated;
GRANT EXECUTE ON FUNCTION public.researcher_get(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.researcher_submit_contact(uuid, text, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.work_queue_counts()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'total', count(*),
    'highPriority', count(*) FILTER (WHERE priority = 'HIGH' AND actionability = 'ACTIONABLE'),
    'actionable', count(*) FILTER (WHERE actionability = 'ACTIONABLE'),
    'needsReview', count(*) FILTER (WHERE actionability = 'NEEDS_REVIEW'),
    'notActionable', count(*) FILTER (WHERE actionability = 'NOT_ACTIONABLE'),
    'unqualified', count(*) FILTER (WHERE actionability IS NULL),
    'deadlinesThisWeek', count(*) FILTER (WHERE action_timing IN ('OVERDUE','TODAY','NEXT_3_DAYS','NEXT_7_DAYS')),
    'draftsToReview', count(*) FILTER (WHERE draft_status IN ('DRAFT_READY','C4_REVIEW')),
    'readyToSend', count(*) FILTER (WHERE outreach_status = 'READY_TO_SEND' AND archived_at IS NULL AND outreach_sent_at IS NULL AND promoted_lead_id IS NULL),
    'needsContact', count(*) FILTER (WHERE outreach_status = 'APPROVED' AND archived_at IS NULL AND outreach_sent_at IS NULL AND promoted_lead_id IS NULL),
    'needsPricingInfo', count(*) FILTER (WHERE pricing_status = 'NEEDS_INFORMATION'),
    'replies', count(*) FILTER (WHERE funnel_stage = 'REPLIED'),
    'outdated', count(*) FILTER (WHERE action_package_outdated),
    'pending', count(*) FILTER (WHERE qualification_pending AND outreach_status <> 'NOT_INTERESTED'),
    'markets', (SELECT coalesce(jsonb_agg(DISTINCT source_market ORDER BY source_market), '[]') FROM opportunities WHERE source_market IS NOT NULL AND NOT is_demo),
    'services', (SELECT coalesce(jsonb_agg(DISTINCT recommended_service ORDER BY recommended_service), '[]') FROM opportunities WHERE recommended_service IS NOT NULL AND NOT is_demo)
  ) FROM opportunities WHERE NOT is_demo
$$;

CREATE OR REPLACE FUNCTION public.opportunity_filter_options()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'projectTypes', (SELECT coalesce(jsonb_agg(DISTINCT k ORDER BY k), '[]') FROM
      (SELECT coalesce(permit_category, detected_project_type) k FROM opportunities) t WHERE k IS NOT NULL),
    'sources', (SELECT coalesce(jsonb_agg(DISTINCT source ORDER BY source), '[]') FROM opportunities WHERE source IS NOT NULL),
    'markets', (SELECT coalesce(jsonb_agg(DISTINCT m ORDER BY m), '[]') FROM (SELECT coalesce(coverage_market, city) m FROM opportunities) x WHERE m IS NOT NULL),
    'services', (SELECT coalesce(jsonb_agg(DISTINCT s ORDER BY s), '[]') FROM opportunities, unnest(recommended_services) s),
    'noticeTypes', (SELECT coalesce(jsonb_agg(DISTINCT notice_type ORDER BY notice_type), '[]') FROM opportunities WHERE notice_type IS NOT NULL),
    'setAsides', (SELECT coalesce(jsonb_agg(DISTINCT set_aside ORDER BY set_aside), '[]') FROM opportunities WHERE set_aside IS NOT NULL)
  )
$$;
GRANT EXECUTE ON FUNCTION public.opportunity_filter_options() TO authenticated;

-- A single transaction for the free queue, scheduled catch-up and staff review.
-- Authenticated requests use existing staff RLS. Researchers retain their narrow RPC.
CREATE OR REPLACE FUNCTION public.attach_opportunity_contact(_candidate_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE c public.contact_candidates%ROWTYPE;
BEGIN
  SELECT * INTO c FROM public.contact_candidates
    WHERE id = _candidate_id AND review_status = 'PENDING' FOR UPDATE;
  IF NOT FOUND OR NOT public.opportunity_has_email(c.email)
     OR c.result_state NOT IN ('VERIFIED','PUBLIC_VERIFIED','INFERRED_VERIFIED','PUBLIC_UNVERIFIED')
     OR (auth.uid() IS NULL AND (c.entity_type_review OR EXISTS (
         SELECT 1 FROM public.contact_candidates old
         WHERE old.opportunity_id = c.opportunity_id AND lower(old.email) = lower(c.email)
           AND old.review_status IN ('REJECTED','WRONG_PERSON','WRONG_COMPANY','RESEARCH_LATER')
       ))) THEN RETURN false; END IF;
  UPDATE public.opportunities SET
    email = c.email, contact_name = CASE WHEN c.email_kind <> 'GENERAL' THEN c.person_name END,
    contact_title = CASE WHEN c.email_kind = 'GENERAL' THEN 'Company contact' ELSE c.person_title END,
    contact_source = c.source_url, contact_confidence = c.result_state,
    contact_approved_at = clock_timestamp(), contact_candidate_id = c.id
  WHERE id = c.opportunity_id AND outreach_status = 'APPROVED'
    AND NOT public.opportunity_has_email(email) AND NOT is_demo
    AND archived_at IS NULL AND outreach_sent_at IS NULL AND promoted_lead_id IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.contact_candidates SET review_status = 'APPROVED', reviewed_at = now(), reviewed_by = auth.uid()
    WHERE id = c.id;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.attach_opportunity_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attach_opportunity_contact(uuid) TO authenticated, service_role;

-- A withdrawn match must leave the queue immediately. Never clear a later
-- correction, the confirmed contact of a different candidate, or sent history.
CREATE OR REPLACE FUNCTION public.detach_rejected_contact()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  UPDATE public.opportunities SET email = NULL, contact_name = NULL, contact_title = NULL,
    contact_source = NULL, contact_confidence = NULL, contact_candidate_id = NULL, contact_approved_at = NULL
  WHERE id = OLD.opportunity_id AND contact_candidate_id = OLD.id
    AND lower(btrim(email)) = lower(btrim(OLD.email))
    AND outreach_status IN ('APPROVED','READY_TO_SEND') AND outreach_sent_at IS NULL
    AND promoted_lead_id IS NULL AND archived_at IS NULL AND NOT is_demo;
  RETURN NEW;
END $$;
CREATE TRIGGER c4_detach_rejected_contact AFTER UPDATE OF review_status ON public.contact_candidates
  FOR EACH ROW WHEN (OLD.review_status = 'APPROVED' AND NEW.review_status IN
    ('REJECTED','WRONG_PERSON','WRONG_COMPANY','RESEARCH_LATER','COMPANY_CONTACT'))
  EXECUTE FUNCTION public.detach_rejected_contact();
