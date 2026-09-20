-- Phase 5B: SAM.gov federal procurement intelligence.

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS notice_id text,
  ADD COLUMN IF NOT EXISTS notice_type text,
  ADD COLUMN IF NOT EXISTS solicitation_number text,
  ADD COLUMN IF NOT EXISTS response_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS archive_date date,
  ADD COLUMN IF NOT EXISTS naics_codes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS psc_code text,
  ADD COLUMN IF NOT EXISTS set_aside text,
  ADD COLUMN IF NOT EXISTS set_aside_code text,
  ADD COLUMN IF NOT EXISTS office text,
  ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS award jsonb,
  ADD COLUMN IF NOT EXISTS eligibility_review boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS relevance text,
  ADD COLUMN IF NOT EXISTS relevance_reasons text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_opportunities_notice_id ON public.opportunities (notice_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_response_deadline ON public.opportunities (response_deadline);

ALTER TABLE public.opportunity_signals
  ADD COLUMN IF NOT EXISTS notice_type text,
  ADD COLUMN IF NOT EXISTS response_deadline timestamptz;

-- Every retrieved notice is retained for audit and filter tuning, including the
-- ones that never become an opportunity. Nothing is silently discarded.
CREATE TABLE IF NOT EXISTS public.federal_notice_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id text NOT NULL UNIQUE,
  title text,
  notice_type text,
  agency text,
  office text,
  posted_date date,
  response_deadline timestamptz,
  relevance text NOT NULL,
  intent_strength text,
  reasons text[] NOT NULL DEFAULT '{}',
  service_match text[] NOT NULL DEFAULT '{}',
  delivery_type text,
  set_aside text,
  naics_codes text[] NOT NULL DEFAULT '{}',
  psc_code text,
  city text,
  state text,
  contact_available boolean NOT NULL DEFAULT false,
  expired boolean NOT NULL DEFAULT false,
  became_opportunity boolean NOT NULL DEFAULT false,
  decision_reason text,
  source_url text,
  retrieved_at timestamptz NOT NULL DEFAULT now(),
  raw jsonb NOT NULL DEFAULT '{}'::jsonb
);

GRANT SELECT ON public.federal_notice_candidates TO authenticated;
GRANT ALL ON public.federal_notice_candidates TO service_role;
ALTER TABLE public.federal_notice_candidates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff read federal notice candidates" ON public.federal_notice_candidates;
CREATE POLICY "Staff read federal notice candidates"
  ON public.federal_notice_candidates FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

CREATE INDEX IF NOT EXISTS idx_fed_candidates_relevance ON public.federal_notice_candidates (relevance);
CREATE INDEX IF NOT EXISTS idx_fed_candidates_posted ON public.federal_notice_candidates (posted_date DESC);

-- Official source registration. HTML scraping is never used; the API key is a
-- server-side secret (SAM_GOV_API_KEY).
INSERT INTO public.opportunity_sources
  (slug, name, category, provider_kind, status, requires_paid_plan, market, adapter, agency, dataset,
   endpoint, record_url_template, cursor_field, update_frequency, historical_depth, access_limits, notes, config)
VALUES
  ('sam-gov-contract-opportunities', 'SAM.gov — Contract Opportunities', 'procurement', 'public_api', 'AVAILABLE', false,
   'FEDERAL', 'samgov', 'U.S. General Services Administration',
   'Contract Opportunities (Get Opportunities Public API v2)',
   'https://api.sam.gov/opportunities/v2/search', 'https://sam.gov/opp/{id}/view', 'postedDate',
   'Active notices updated daily; archived notices weekly',
   'Posted-date window up to 365 days per request',
   'Free public API key required from a SAM.gov account. Basic accounts are limited to roughly 10 requests per day; registered entities up to 1,000 per day.',
   'Official GSA Get Opportunities Public API v2. Documented API only — SAM.gov HTML pages are never scraped. Key stored server-side as SAM_GOV_API_KEY. No bid submission, no buyer contact.',
   '{"default_ptype": "o,k,p,r,s,a", "request_budget": 8}'::jsonb)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, provider_kind = EXCLUDED.provider_kind,
  market = EXCLUDED.market, adapter = EXCLUDED.adapter, agency = EXCLUDED.agency,
  dataset = EXCLUDED.dataset, endpoint = EXCLUDED.endpoint,
  record_url_template = EXCLUDED.record_url_template, cursor_field = EXCLUDED.cursor_field,
  update_frequency = EXCLUDED.update_frequency, historical_depth = EXCLUDED.historical_depth,
  access_limits = EXCLUDED.access_limits, notes = EXCLUDED.notes;