-- New verified users wait for the C4 owner. A link in a notice never grants a role.
DROP TRIGGER IF EXISTS on_auth_user_bootstrap ON auth.users;
CREATE TABLE public.access_reviews (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  address text NOT NULL, requested_at timestamptz NOT NULL DEFAULT now(),
  decision text NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending','approved','denied','revoked')),
  decided_at timestamptz, decided_by uuid, notified_at timestamptz,
  retry_at timestamptz NOT NULL DEFAULT now(), attempts int NOT NULL DEFAULT 0
);
ALTER TABLE public.access_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.access_reviews FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE ON public.access_reviews TO service_role;

CREATE FUNCTION public.c4_is_owner() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT FROM auth.users u WHERE u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL
  AND lower(u.email)='chris@consultc4.com' AND public.has_role(u.id,'admin'))
$$;
REVOKE ALL ON FUNCTION public.c4_is_owner() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.c4_is_owner() TO authenticated;

-- Keep the signup path independent of the mail provider. Re-verify a change
-- of address before the new identity can use any previous grant.
CREATE FUNCTION public.c4_access_after_confirmation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF lower(NEW.email) IS DISTINCT FROM lower(OLD.email) THEN
      DELETE FROM public.user_roles WHERE user_id=NEW.id;
      DELETE FROM public.access_reviews WHERE user_id=NEW.id;
    ELSIF OLD.email_confirmed_at IS NOT NULL THEN RETURN NEW;
    END IF;
  END IF;
  IF NEW.email_confirmed_at IS NOT NULL AND NEW.email IS NOT NULL THEN
    INSERT INTO public.access_reviews(user_id,address,decision)
      VALUES(NEW.id,lower(NEW.email),CASE WHEN EXISTS(SELECT FROM public.user_roles WHERE user_id=NEW.id)
      THEN 'approved' ELSE 'pending' END) ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.c4_access_after_confirmation() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER c4_verified_request AFTER INSERT OR UPDATE OF email_confirmed_at,email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.c4_access_after_confirmation();
INSERT INTO public.access_reviews(user_id,address,decision)
SELECT u.id,lower(u.email),CASE WHEN EXISTS(SELECT FROM public.user_roles r WHERE r.user_id=u.id)
THEN 'approved' ELSE 'pending' END FROM auth.users u WHERE u.email IS NOT NULL AND u.email_confirmed_at IS NOT NULL;

-- Retire the earlier unscoped role toggles. Only the verified owner can manage access.
REVOKE EXECUTE ON FUNCTION public.admin_set_role(uuid,public.app_role,boolean),public.admin_revoke_all(uuid),public.admin_list_users() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.c4_access_list() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF NOT public.c4_is_owner() THEN RAISE EXCEPTION 'Only the C4 owner can manage accounts'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
    'request_id',a.request_id,'email',a.address,'decision',a.decision,'notified',a.notified_at IS NOT NULL,
    'attempts',a.attempts,'requested_at',a.requested_at,'self',a.user_id=auth.uid(),
    'role',(SELECT role FROM public.user_roles WHERE user_id=u.id ORDER BY role LIMIT 1),
    'contacts',(SELECT count(*) FROM public.opportunities WHERE manual_research_by=a.user_id),
    'last_sign_in_at',u.last_sign_in_at
  ) ORDER BY (a.decision='pending') DESC,a.requested_at DESC)
  FROM public.access_reviews a JOIN auth.users u ON u.id=a.user_id AND lower(u.email)=a.address
  WHERE u.email_confirmed_at IS NOT NULL),'[]'::jsonb);
END $$;

CREATE FUNCTION public.c4_review_access(_request uuid,_action text,_prior text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE a public.access_reviews%ROWTYPE; existing_role text;
BEGIN
  IF NOT public.c4_is_owner() THEN RAISE EXCEPTION 'Only the C4 owner can manage accounts'; END IF;
  SELECT r.* INTO a FROM public.access_reviews r JOIN auth.users u ON u.id=r.user_id
    WHERE r.request_id=_request AND u.email_confirmed_at IS NOT NULL AND lower(u.email)=r.address FOR UPDATE OF r;
  IF NOT FOUND OR a.user_id=auth.uid() THEN RAISE EXCEPTION 'Cannot change this account'; END IF;
  SELECT role::text INTO existing_role FROM public.user_roles WHERE user_id=a.user_id ORDER BY role LIMIT 1;
  IF coalesce(existing_role,a.decision) IS DISTINCT FROM _prior THEN RAISE EXCEPTION 'Access changed. Refresh the list.'; END IF;
  IF _action IS NULL OR _action NOT IN ('admin','researcher','scan_tech','bim_consultant','deny','revoke')
    OR (_action='deny' AND a.decision<>'pending') OR (_action='revoke' AND existing_role IS NULL) THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  IF existing_role=_action THEN RETURN; END IF;
  DELETE FROM public.user_roles WHERE user_id=a.user_id;
  IF _action NOT IN ('deny','revoke') THEN
    INSERT INTO public.user_roles(user_id,role) VALUES(a.user_id,_action::public.app_role);
  END IF;
  UPDATE public.access_reviews SET decided_by=auth.uid(),decided_at=now(),
   decision=CASE _action WHEN 'deny' THEN 'denied' WHEN 'revoke' THEN 'revoked' ELSE 'approved' END
   WHERE user_id=a.user_id;
END $$;
CREATE FUNCTION public.c4_access_state() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT decision FROM public.access_reviews WHERE user_id=auth.uid()
$$;
REVOKE ALL ON FUNCTION public.c4_access_list(),public.c4_review_access(uuid,text,text),public.c4_access_state() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.c4_access_list(),public.c4_review_access(uuid,text,text),public.c4_access_state() TO authenticated;

CREATE FUNCTION public.claim_access_notices() RETURNS TABLE(request_id uuid,address text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH due AS (SELECT a.user_id FROM public.access_reviews a JOIN auth.users u ON u.id=a.user_id
   WHERE a.decision='pending' AND a.notified_at IS NULL AND a.retry_at<=now() AND a.attempts<10
   AND lower(u.email)=a.address AND u.email_confirmed_at IS NOT NULL
   AND NOT EXISTS (SELECT FROM public.user_roles r WHERE r.user_id=a.user_id)
   ORDER BY a.requested_at LIMIT 5 FOR UPDATE OF a SKIP LOCKED)
 UPDATE public.access_reviews a SET retry_at=now()+interval '3 minutes' * (1+least(10,a.attempts)),attempts=a.attempts+1
 FROM due WHERE due.user_id=a.user_id RETURNING a.request_id,a.address
$$;
REVOKE ALL ON FUNCTION public.claim_access_notices() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_access_notices() TO service_role;
CREATE FUNCTION public.run_access_notices() RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE tok text; rid bigint;
BEGIN
 IF NOT EXISTS(SELECT FROM public.access_reviews WHERE decision='pending' AND notified_at IS NULL AND retry_at<=now() AND attempts<10) THEN RETURN NULL; END IF;
 SELECT token INTO tok FROM public.internal_tokens WHERE name='acquisition_cron';
 IF tok IS NULL THEN RAISE EXCEPTION 'Missing scheduler credential'; END IF;
 SELECT net.http_post(url:='https://consultc4.com/functions/v1/access-notices',
 headers:=jsonb_build_object('Content-Type','application/json','x-c4-cron-token',tok),
 body:='{}'::jsonb,timeout_milliseconds:=45000) INTO rid;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.run_access_notices() FROM PUBLIC,anon,authenticated;

-- Project members never receive lead table access or a list of other members.
CREATE TABLE public.project_assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
 member uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 duty public.app_role NOT NULL CHECK(duty IN ('scan_tech','bim_consultant')),
 brief text NOT NULL CHECK(length(btrim(brief)) BETWEEN 1 AND 2400),
 due_date date, progress text NOT NULL DEFAULT 'Assigned' CHECK(progress IN ('Assigned','In progress','Blocked','Done')),
 progress_note text NOT NULL DEFAULT '' CHECK(length(progress_note)<=1200),
 assigned_by uuid NOT NULL, changed_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz
);
CREATE UNIQUE INDEX project_current_member ON public.project_assignments(lead_id,member) WHERE ended_at IS NULL;
CREATE INDEX project_member_jobs ON public.project_assignments(member) WHERE ended_at IS NULL;
ALTER TABLE public.project_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_assignments FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.project_assignments TO service_role;

CREATE FUNCTION public.close_member_assignments() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF TG_TABLE_NAME='user_roles' THEN
    UPDATE public.project_assignments SET ended_at=now() WHERE member=OLD.user_id AND duty=OLD.role AND ended_at IS NULL;
  ELSE
    UPDATE public.project_assignments SET ended_at=now() WHERE lead_id=NEW.id AND ended_at IS NULL;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.close_member_assignments() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER close_role_assignments AFTER DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.close_member_assignments();
CREATE TRIGGER close_job_assignments AFTER UPDATE OF status ON public.leads FOR EACH ROW
 WHEN (OLD.status IN ('WON','ACTIVE') AND NEW.status NOT IN ('WON','ACTIVE')) EXECUTE FUNCTION public.close_member_assignments();

CREATE FUNCTION public.c4_project_team(_lead uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin required'; END IF;
 RETURN jsonb_build_object('members',coalesce((
  SELECT jsonb_agg(jsonb_build_object('id',r.user_id,'email',u.email,'role',r.role) ORDER BY u.email)
  FROM public.user_roles r JOIN auth.users u ON u.id=r.user_id
  WHERE r.role IN ('scan_tech','bim_consultant') AND u.email_confirmed_at IS NOT NULL),'[]'::jsonb),
  'jobs',coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('email',u.email) ORDER BY a.ended_at DESC NULLS FIRST,a.changed_at DESC)
   FROM public.project_assignments a JOIN auth.users u ON u.id=a.member WHERE a.lead_id=_lead),'[]'::jsonb));
END $$;
CREATE FUNCTION public.c4_assign_work(_lead uuid,_member uuid,_duty public.app_role,_brief text,_due date,_existing uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE k uuid;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin required'; END IF;
 PERFORM 1 FROM public.leads WHERE id=_lead AND status IN ('WON','ACTIVE') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Project must be won or active'; END IF;
 PERFORM 1 FROM public.user_roles r JOIN auth.users u ON u.id=r.user_id
 WHERE r.user_id=_member AND r.role=_duty AND r.role IN ('scan_tech','bim_consultant') AND u.email_confirmed_at IS NOT NULL FOR SHARE OF r;
 IF NOT FOUND THEN RAISE EXCEPTION 'Select an approved team member'; END IF;
 IF _existing IS NULL THEN
   INSERT INTO public.project_assignments(lead_id,member,duty,brief,due_date,assigned_by)
    VALUES(_lead,_member,_duty,btrim(_brief),_due,auth.uid()) RETURNING id INTO k;
 ELSE
   UPDATE public.project_assignments SET brief=btrim(_brief),due_date=_due,changed_at=now()
    WHERE id=_existing AND member=_member AND lead_id=_lead AND duty=_duty AND ended_at IS NULL RETURNING id INTO k;
   IF NOT FOUND THEN RAISE EXCEPTION 'Assignment has ended'; END IF;
 END IF;
 RETURN k;
END $$;
CREATE FUNCTION public.c4_unassign(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin required'; END IF;
 UPDATE public.project_assignments SET ended_at=now() WHERE id=_id AND ended_at IS NULL;
END $$;
CREATE FUNCTION public.c4_my_work() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'id',a.id,'reference',l.reference,'site',concat_ws(', ',l.address,l.city,l.state),
   'project_type',l.project_type,'duty',a.duty,'brief',a.brief,'due_date',a.due_date,
   'progress',a.progress,'progress_note',a.progress_note,'changed_at',a.changed_at)
   ORDER BY (a.progress='Done'),a.due_date NULLS LAST,a.changed_at DESC),'[]'::jsonb)
 FROM public.project_assignments a JOIN public.leads l ON l.id=a.lead_id
 WHERE a.member=auth.uid() AND a.ended_at IS NULL AND l.status IN ('WON','ACTIVE') AND public.has_role(auth.uid(),a.duty)
$$;
CREATE FUNCTION public.c4_update_work(_id uuid,_progress text,_note text,_expected timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE public.project_assignments a SET progress=_progress,progress_note=btrim(coalesce(_note,'')),changed_at=clock_timestamp()
 FROM public.leads l WHERE a.lead_id=l.id AND a.id=_id AND a.member=auth.uid() AND a.ended_at IS NULL AND a.changed_at=_expected
 AND public.has_role(auth.uid(),a.duty) AND l.status IN ('WON','ACTIVE');
 IF NOT FOUND THEN RAISE EXCEPTION 'Assignment changed or no longer available. Refresh your list.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.c4_project_team(uuid),public.c4_assign_work(uuid,uuid,public.app_role,text,date,uuid),public.c4_unassign(uuid),public.c4_my_work(),public.c4_update_work(uuid,text,text,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.c4_project_team(uuid),public.c4_assign_work(uuid,uuid,public.app_role,text,date,uuid),public.c4_unassign(uuid),public.c4_my_work(),public.c4_update_work(uuid,text,text,timestamptz) TO authenticated;
