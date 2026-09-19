-- Phase 3: opportunity / acquisition intelligence layer.

-- 1. Source registry: modular adapters, nothing connected yet.
CREATE TABLE public.opportunity_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL,              -- permits | property | company_enrichment | email_verification | project_intelligence | manual | webhook
  provider_kind text NOT NULL,         -- public_api | licensed_api | open_dataset | csv_import | n8n_webhook | manual
  status text NOT NULL DEFAULT 'NOT_CONNECTED', -- NOT_CONNECTED | AVAILABLE | CONNECTED | DEMO
  requires_paid_plan boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.opportunity_sources TO authenticated;
GRANT ALL ON public.opportunity_sources TO service_role;
ALTER TABLE public.opportunity_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff all" ON public.opportunity_sources FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff'));

-- 2. Expand opportunities into the acquisition workspace record.
ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'PROJECT',           -- PROJECT | ACCOUNT
  ADD COLUMN IF NOT EXISTS company text,
  ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES public.companies(id),
  ADD COLUMN IF NOT EXISTS organization_type text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS property_name text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS contact_name text,
  ADD COLUMN IF NOT EXISTS contact_title text,
  ADD COLUMN IF NOT EXISTS contact_role_match text,                        -- PREFERRED | ACCEPTABLE | WEAK | UNKNOWN
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS contact_source text,
  ADD COLUMN IF NOT EXISTS contact_confidence text,
  ADD COLUMN IF NOT EXISTS source text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS trigger text,
  ADD COLUMN IF NOT EXISTS trigger_slug text,
  ADD COLUMN IF NOT EXISTS trigger_date date,
  ADD COLUMN IF NOT EXISTS detected_project_type text,
  ADD COLUMN IF NOT EXISTS recommended_service text,
  ADD COLUMN IF NOT EXISTS recommended_services text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS recommended_equipment text,
  ADD COLUMN IF NOT EXISTS square_feet numeric,
  ADD COLUMN IF NOT EXISTS acres numeric,
  ADD COLUMN IF NOT EXISTS potential_value_low numeric,
  ADD COLUMN IF NOT EXISTS potential_value_high numeric,
  ADD COLUMN IF NOT EXISTS potential_value_basis text,
  ADD COLUMN IF NOT EXISTS pricing_mode text,
  ADD COLUMN IF NOT EXISTS coverage_market text,
  ADD COLUMN IF NOT EXISTS coverage_status text,                           -- COVERED | REVIEW_REQUIRED
  ADD COLUMN IF NOT EXISTS confidence text,                                -- HIGH | MEDIUM | LOW
  ADD COLUMN IF NOT EXISTS priority text,                                  -- HIGH | MEDIUM | LOW
  ADD COLUMN IF NOT EXISTS priority_score numeric,
  ADD COLUMN IF NOT EXISTS priority_reasons text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS outreach_status text NOT NULL DEFAULT 'NOT_RESEARCHED',
  ADD COLUMN IF NOT EXISTS outreach_subject text,
  ADD COLUMN IF NOT EXISTS outreach_body text,
  ADD COLUMN IF NOT EXISTS outreach_landing_page text,
  ADD COLUMN IF NOT EXISTS outreach_url text,
  ADD COLUMN IF NOT EXISTS outreach_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS outreach_approved_by uuid,
  ADD COLUMN IF NOT EXISTS campaign_slug text,
  ADD COLUMN IF NOT EXISTS utm_content text,
  ADD COLUMN IF NOT EXISTS existing_client boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS dedupe_key text,
  ADD COLUMN IF NOT EXISTS signal_count integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS last_activity_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS promoted_lead_id uuid REFERENCES public.leads(id),
  ADD COLUMN IF NOT EXISTS promoted_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS opportunities_dedupe_key_unique
  ON public.opportunities (dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS opportunities_priority_idx ON public.opportunities (priority);
CREATE INDEX IF NOT EXISTS opportunities_outreach_status_idx ON public.opportunities (outreach_status);

DROP TRIGGER IF EXISTS t_opportunities_touch ON public.opportunities;
CREATE TRIGGER t_opportunities_touch BEFORE UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 3. Evidence: every signal that produced or enriched an opportunity.
CREATE TABLE public.opportunity_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  source text NOT NULL,
  source_url text,
  source_record_id text,
  trigger text,
  trigger_slug text,
  trigger_date date,
  detected_at timestamptz NOT NULL DEFAULT now(),
  summary text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS opportunity_signals_opportunity_idx ON public.opportunity_signals (opportunity_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.opportunity_signals TO authenticated;
GRANT ALL ON public.opportunity_signals TO service_role;
ALTER TABLE public.opportunity_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff all" ON public.opportunity_signals FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff'));

-- 4. Source registry seed — architecture only, nothing connected.
INSERT INTO public.opportunity_sources (slug, name, category, provider_kind, status, requires_paid_plan, notes) VALUES
  ('manual-csv','Manual CSV import','manual','csv_import','AVAILABLE',false,'Field-mapped CSV import in the admin hub.'),
  ('n8n-webhook','n8n ingestion webhook','webhook','n8n_webhook','AVAILABLE',false,'Authenticated edge function ingest-opportunity.'),
  ('permits-open-data','Municipal permit open data','permits','public_api','NOT_CONNECTED',false,'City/county open-data permit APIs (Socrata and similar).'),
  ('property-transactions','Property transaction records','property','licensed_api','NOT_CONNECTED',true,'Commercial property sale / acquisition records.'),
  ('project-intelligence','Construction project intelligence','project_intelligence','licensed_api','NOT_CONNECTED',true,'Bidding, design and renovation project feeds.'),
  ('company-enrichment','Company and contact enrichment','company_enrichment','licensed_api','NOT_CONNECTED',true,'Firm, role and contact enrichment provider.'),
  ('email-verification','Email verification','email_verification','licensed_api','NOT_CONNECTED',true,'Deliverability check before any sending is enabled.')
ON CONFLICT (slug) DO NOTHING;
