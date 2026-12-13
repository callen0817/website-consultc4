-- The established C4 owner must confirm their address through Supabase Auth.
-- No grant on signup, unverified email changes, metadata, or a first-user race.
BEGIN;
CREATE OR REPLACE FUNCTION public.c4_confirm_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND lower(NEW.email)='chris@consultc4.com'
    AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role='admin') THEN
    INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.c4_confirm_owner() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER c4_verified_owner AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.c4_confirm_owner();
COMMIT;
SELECT count(*) current_admins FROM public.user_roles WHERE role='admin';
