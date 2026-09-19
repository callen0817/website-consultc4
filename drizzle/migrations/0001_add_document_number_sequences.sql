CREATE SEQUENCE public.proposal_number_seq AS bigint START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE public.invoice_number_seq AS bigint START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;

CREATE OR REPLACE FUNCTION public.assign_proposal_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF NEW.proposal_number IS NULL OR btrim(NEW.proposal_number) = '' THEN
    NEW.proposal_number := lpad(nextval('public.proposal_number_seq')::text, 3, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_invoice_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF NEW.invoice_number IS NULL OR btrim(NEW.invoice_number) = '' THEN
    NEW.invoice_number := lpad(nextval('public.invoice_number_seq')::text, 3, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER t_proposals_assign_number
BEFORE INSERT ON public.proposal_records
FOR EACH ROW EXECUTE FUNCTION public.assign_proposal_number();

CREATE TRIGGER t_invoices_assign_number
BEFORE INSERT ON public.invoice_records
FOR EACH ROW EXECUTE FUNCTION public.assign_invoice_number();

GRANT EXECUTE ON FUNCTION public.assign_proposal_number() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.assign_invoice_number() TO authenticated, service_role;

CREATE UNIQUE INDEX proposal_records_number_unique
ON public.proposal_records (proposal_number)
WHERE proposal_number IS NOT NULL;

CREATE UNIQUE INDEX invoice_records_number_unique
ON public.invoice_records (invoice_number)
WHERE invoice_number IS NOT NULL;