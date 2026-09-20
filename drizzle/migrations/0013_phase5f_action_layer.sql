-- Phase 5F/5G: Action Packages, deterministic outreach drafts, outcome tracking.

CREATE TABLE public.action_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid REFERENCES public.opportunities(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1,
  is_current boolean NOT NULL DEFAULT true,
  actionability text NOT NULL,
  actionability_reasons text[] NOT NULL DEFAULT '{}',
  why_it_matters text,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  package jsonb NOT NULL DEFAULT '{}'::jsonb,
  service_match text[] NOT NULL DEFAULT '{}',
  capture_method text,
  service_delivery text,
  territory_result text,
  territory_tier text,
  territory_distance_miles numeric,
  pricing_status text,
  pricing jsonb NOT NULL DEFAULT '{}'::jsonb,
  pricing_missing text[] NOT NULL DEFAULT '{}',
  recipient jsonb NOT NULL DEFAULT '{}'::jsonb,
  next_action text,
  next_action_reason text,
  action_timing text,
  deadline_date date,
  evidence_fingerprint text NOT NULL,
  outdated boolean NOT NULL DEFAULT false,
  outdated_reasons text[] NOT NULL DEFAULT '{}',
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT action_packages_subject_ck CHECK (opportunity_id IS NOT NULL OR lead_id IS NOT NULL)
);
CREATE INDEX action_packages_opportunity_idx ON public.action_packages(opportunity_id);
CREATE INDEX action_packages_lead_idx ON public.action_packages(lead_id);
CREATE UNIQUE INDEX action_packages_current_opp_idx ON public.action_packages(opportunity_id) WHERE is_current AND opportunity_id IS NOT NULL;
CREATE UNIQUE INDEX action_packages_current_lead_idx ON public.action_packages(lead_id) WHERE is_current AND lead_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.action_packages TO authenticated;
GRANT ALL ON public.action_packages TO service_role;
ALTER TABLE public.action_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read action packages" ON public.action_packages FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Staff write action packages" ON public.action_packages FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Staff update action packages" ON public.action_packages FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Staff delete action packages" ON public.action_packages FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.outreach_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_package_id uuid REFERENCES public.action_packages(id) ON DELETE CASCADE,
  opportunity_id uuid REFERENCES public.opportunities(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1,
  is_current boolean NOT NULL DEFAULT true,
  generator text NOT NULL DEFAULT 'DETERMINISTIC_TEMPLATE',
  template_family text NOT NULL,
  template_version text NOT NULL,
  action_package_version integer,
  recipient_contact_id uuid REFERENCES public.intel_contacts(id) ON DELETE SET NULL,
  recipient_name text,
  recipient_role text,
  recipient_email text,
  subject text NOT NULL,
  body text NOT NULL,
  evidence_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  pricing_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'DRAFT_READY',
  edited_by_c4 boolean NOT NULL DEFAULT false,
  contains_pricing boolean NOT NULL DEFAULT false,
  generated_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid,
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outreach_drafts_opportunity_idx ON public.outreach_drafts(opportunity_id);
CREATE INDEX outreach_drafts_lead_idx ON public.outreach_drafts(lead_id);
CREATE INDEX outreach_drafts_status_idx ON public.outreach_drafts(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.outreach_drafts TO authenticated;
GRANT ALL ON public.outreach_drafts TO service_role;
ALTER TABLE public.outreach_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read drafts" ON public.outreach_drafts FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Staff insert drafts" ON public.outreach_drafts FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Staff update drafts" ON public.outreach_drafts FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Admin delete drafts" ON public.outreach_drafts FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.opportunity_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid REFERENCES public.opportunities(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  stage text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  lost_reason text,
  revenue numeric,
  notes text,
  attribution jsonb NOT NULL DEFAULT '{}'::jsonb,
  recorded_by uuid,
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT opportunity_outcomes_subject_ck CHECK (opportunity_id IS NOT NULL OR lead_id IS NOT NULL)
);
CREATE INDEX opportunity_outcomes_opportunity_idx ON public.opportunity_outcomes(opportunity_id);
CREATE INDEX opportunity_outcomes_lead_idx ON public.opportunity_outcomes(lead_id);
CREATE INDEX opportunity_outcomes_stage_idx ON public.opportunity_outcomes(stage);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.opportunity_outcomes TO authenticated;
GRANT ALL ON public.opportunity_outcomes TO service_role;
ALTER TABLE public.opportunity_outcomes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read outcomes" ON public.opportunity_outcomes FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Staff insert outcomes" ON public.opportunity_outcomes FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Staff update outcomes" ON public.opportunity_outcomes FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY "Admin delete outcomes" ON public.opportunity_outcomes FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Working state carried on the opportunity / lead for queue filtering.
ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS actionability text,
  ADD COLUMN IF NOT EXISTS actionability_reasons text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS action_package_id uuid REFERENCES public.action_packages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS action_package_outdated boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS next_action text,
  ADD COLUMN IF NOT EXISTS next_action_reason text,
  ADD COLUMN IF NOT EXISTS action_timing text,
  ADD COLUMN IF NOT EXISTS action_deadline date,
  ADD COLUMN IF NOT EXISTS pricing_status text,
  ADD COLUMN IF NOT EXISTS draft_status text,
  ADD COLUMN IF NOT EXISTS funnel_stage text NOT NULL DEFAULT 'DISCOVERED',
  ADD COLUMN IF NOT EXISTS funnel_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS lost_reason text,
  ADD COLUMN IF NOT EXISTS won_revenue numeric,
  ADD COLUMN IF NOT EXISTS proposal_state text;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS actionability text,
  ADD COLUMN IF NOT EXISTS actionability_reasons text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS action_package_id uuid REFERENCES public.action_packages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS action_package_outdated boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS next_action text,
  ADD COLUMN IF NOT EXISTS next_action_reason text,
  ADD COLUMN IF NOT EXISTS action_timing text,
  ADD COLUMN IF NOT EXISTS action_deadline date,
  ADD COLUMN IF NOT EXISTS pricing_status text,
  ADD COLUMN IF NOT EXISTS draft_status text,
  ADD COLUMN IF NOT EXISTS funnel_stage text NOT NULL DEFAULT 'DISCOVERED',
  ADD COLUMN IF NOT EXISTS funnel_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS lost_reason text,
  ADD COLUMN IF NOT EXISTS won_revenue numeric,
  ADD COLUMN IF NOT EXISTS proposal_state text,
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS opportunities_actionability_idx ON public.opportunities(actionability);
CREATE INDEX IF NOT EXISTS opportunities_next_action_idx ON public.opportunities(next_action);
CREATE INDEX IF NOT EXISTS leads_actionability_idx ON public.leads(actionability);

CREATE TRIGGER action_packages_touch BEFORE UPDATE ON public.action_packages
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER outreach_drafts_touch BEFORE UPDATE ON public.outreach_drafts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();