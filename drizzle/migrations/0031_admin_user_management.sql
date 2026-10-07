CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE(user_id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, roles text[], contacts_added bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  RETURN QUERY SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at,
    coalesce((SELECT array_agg(r.role::text ORDER BY r.role::text) FROM user_roles r WHERE r.user_id = u.id), '{}'),
    (SELECT count(*) FROM opportunities o WHERE o.manual_research_by = u.id)
  FROM auth.users u ORDER BY u.created_at;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_role(_user_id uuid, _role app_role, _grant boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _user_id = auth.uid() AND NOT _grant THEN RAISE EXCEPTION 'you cannot remove your own access'; END IF;
  IF _grant THEN
    INSERT INTO user_roles(user_id, role) VALUES (_user_id, _role) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM user_roles WHERE user_id = _user_id AND role = _role;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_revoke_all(_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _user_id = auth.uid() THEN RAISE EXCEPTION 'you cannot remove your own access'; END IF;
  DELETE FROM user_roles WHERE user_id = _user_id;
END $$;

REVOKE ALL ON FUNCTION public.admin_list_users() FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_set_role(uuid, app_role, boolean) FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_revoke_all(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_role(uuid, app_role, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revoke_all(uuid) TO authenticated;