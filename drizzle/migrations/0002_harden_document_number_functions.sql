REVOKE ALL ON FUNCTION public.assign_proposal_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_invoice_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_proposal_number() TO service_role;
GRANT EXECUTE ON FUNCTION public.assign_invoice_number() TO service_role;
ALTER FUNCTION public.touch_updated_at() SET search_path = public, pg_catalog;