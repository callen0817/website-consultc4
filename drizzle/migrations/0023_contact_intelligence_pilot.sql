ALTER TABLE public.intel_companies
  ADD COLUMN IF NOT EXISTS domain text,
  ADD COLUMN IF NOT EXISTS domain_method text,
  ADD COLUMN IF NOT EXISTS domain_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS contact_form_url text,
  ADD COLUMN IF NOT EXISTS enrichment_status text,
  ADD COLUMN IF NOT EXISTS enrichment_detail jsonb,
  ADD COLUMN IF NOT EXISTS enriched_at timestamptz;

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS contact_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS contact_candidate_id uuid;

CREATE TABLE public.contact_pilot_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  opportunity_ids uuid[] NOT NULL,
  selection jsonb,
  processed_ids uuid[] NOT NULL DEFAULT '{}',
  usage jsonb NOT NULL DEFAULT '{}'::jsonb,
  metrics jsonb,
  status text NOT NULL DEFAULT 'RUNNING',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.contact_pilot_runs TO authenticated;
GRANT ALL ON public.contact_pilot_runs TO service_role;
ALTER TABLE public.contact_pilot_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read pilot runs" ON public.contact_pilot_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

CREATE TABLE public.contact_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid REFERENCES public.contact_pilot_runs(id) ON DELETE SET NULL,
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.intel_companies(id) ON DELETE SET NULL,
  company_name text,
  project_relationship text,
  selection_reason text,
  target_role text,
  person_name text,
  person_title text,
  email text,
  email_kind text,
  phone text,
  contact_form_url text,
  result_state text NOT NULL,
  contactability text[] NOT NULL DEFAULT '{}',
  why_this_person text,
  source text,
  source_url text,
  observed_at timestamptz,
  verification_provider text,
  verification_at timestamptz,
  verification_result text,
  company_reused boolean NOT NULL DEFAULT false,
  evidence jsonb,
  review_status text NOT NULL DEFAULT 'PENDING',
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contact_candidates_opp ON public.contact_candidates(opportunity_id);
CREATE INDEX contact_candidates_company ON public.contact_candidates(company_id);
GRANT SELECT, UPDATE ON public.contact_candidates TO authenticated;
GRANT ALL ON public.contact_candidates TO service_role;
ALTER TABLE public.contact_candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read candidates" ON public.contact_candidates FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));
CREATE POLICY "Staff review candidates" ON public.contact_candidates FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));
CREATE TRIGGER contact_candidates_touch BEFORE UPDATE ON public.contact_candidates FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER contact_pilot_runs_touch BEFORE UPDATE ON public.contact_pilot_runs FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();