ALTER TABLE public.opportunities ADD COLUMN IF NOT EXISTS manual_research_by uuid, ADD COLUMN IF NOT EXISTS manual_research_at timestamptz;

CREATE OR REPLACE FUNCTION public.researcher_list()
RETURNS TABLE(id uuid, title text, company text, address text, city text, state text, trigger text, recommended_service text, priority text, has_email boolean, contact_name text, manual_research_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'researcher') OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'not allowed'; END IF;
  RETURN QUERY SELECT o.id, o.title, o.company, o.address, o.city, o.state, o.trigger, o.recommended_service, o.priority,
    (o.email IS NOT NULL AND o.email <> ''), o.contact_name, o.manual_research_at
  FROM opportunities o
  WHERE o.outreach_status = 'READY_TO_SEND' AND NOT o.is_demo AND o.outreach_sent_at IS NULL
  ORDER BY (o.email IS NOT NULL AND o.email <> ''), CASE o.priority WHEN 'HIGH' THEN 0 WHEN 'MEDIUM' THEN 1 ELSE 2 END, o.created_at DESC;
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
  WHERE o.id = _id AND o.outreach_status = 'READY_TO_SEND' AND NOT o.is_demo AND o.outreach_sent_at IS NULL;
  IF r IS NULL THEN RAISE EXCEPTION 'not found'; END IF;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.researcher_submit_contact(_id uuid, _name text, _title text, _email text, _phone text, _source_url text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'researcher') OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _email IS NOT NULL AND _email <> '' AND _email !~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' THEN RAISE EXCEPTION 'invalid email'; END IF;
  IF length(coalesce(_name,'')) > 200 OR length(coalesce(_title,'')) > 200 OR length(coalesce(_phone,'')) > 50 OR length(coalesce(_source_url,'')) > 1000 THEN RAISE EXCEPTION 'too long'; END IF;
  UPDATE opportunities SET
    contact_name = coalesce(nullif(btrim(_name),''), contact_name),
    contact_title = coalesce(nullif(btrim(_title),''), contact_title),
    email = coalesce(nullif(lower(btrim(_email)),''), email),
    phone = coalesce(nullif(btrim(_phone),''), phone),
    contact_source = coalesce('Manual research: ' || nullif(btrim(_source_url),''), 'Manual research'),
    contact_confidence = 'MANUAL',
    contact_approved_at = CASE WHEN nullif(btrim(_email),'') IS NOT NULL THEN now() ELSE contact_approved_at END,
    manual_research_by = auth.uid(), manual_research_at = now()
  WHERE id = _id AND outreach_status = 'READY_TO_SEND' AND NOT is_demo AND outreach_sent_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.researcher_list() FROM public, anon;
REVOKE ALL ON FUNCTION public.researcher_get(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.researcher_submit_contact(uuid, text, text, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.researcher_list() TO authenticated;
GRANT EXECUTE ON FUNCTION public.researcher_get(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.researcher_submit_contact(uuid, text, text, text, text, text) TO authenticated;