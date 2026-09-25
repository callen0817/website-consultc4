CREATE TABLE public.opportunity_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  previous_status text,
  new_status text,
  changed_at timestamptz NOT NULL DEFAULT now(),
  changed_by uuid,
  change_source text NOT NULL,
  reason text,
  batch_id uuid
);
CREATE INDEX opportunity_status_history_opp_idx ON public.opportunity_status_history(opportunity_id, changed_at DESC);
GRANT SELECT ON public.opportunity_status_history TO authenticated;
GRANT ALL ON public.opportunity_status_history TO service_role;
ALTER TABLE public.opportunity_status_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read status history" ON public.opportunity_status_history FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

ALTER TABLE public.opportunities
  ADD COLUMN status_change_source text,
  ADD COLUMN status_change_reason text,
  ADD COLUMN status_change_batch_id uuid;
COMMENT ON COLUMN public.opportunities.status_change_source IS 'Transient: consumed and cleared by status-history trigger';

CREATE OR REPLACE FUNCTION public.log_opportunity_status_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.outreach_status IS DISTINCT FROM OLD.outreach_status THEN
    INSERT INTO public.opportunity_status_history(opportunity_id, previous_status, new_status, changed_by, change_source, reason, batch_id)
    VALUES (NEW.id, OLD.outreach_status, NEW.outreach_status, auth.uid(),
      coalesce(NEW.status_change_source, CASE WHEN auth.uid() IS NULL THEN 'SYSTEM' ELSE 'UNSPECIFIED' END),
      NEW.status_change_reason, NEW.status_change_batch_id);
  END IF;
  NEW.status_change_source := NULL; NEW.status_change_reason := NULL; NEW.status_change_batch_id := NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER t_opportunities_status_history BEFORE UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.log_opportunity_status_change();