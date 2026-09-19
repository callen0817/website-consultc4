-- Phase 4A: live permit intelligence. Reusable municipal connector support.

-- 1. Source registry gains connector + cursor + data-quality columns.
ALTER TABLE public.opportunity_sources
  ADD COLUMN IF NOT EXISTS market text,
  ADD COLUMN IF NOT EXISTS adapter text,              -- socrata | arcgis | csv | webhook
  ADD COLUMN IF NOT EXISTS agency text,
  ADD COLUMN IF NOT EXISTS dataset text,
  ADD COLUMN IF NOT EXISTS endpoint text,
  ADD COLUMN IF NOT EXISTS record_url_template text,
  ADD COLUMN IF NOT EXISTS cursor_field text,
  ADD COLUMN IF NOT EXISTS last_cursor text,
  ADD COLUMN IF NOT EXISTS last_run_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_run_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS data_quality jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS field_availability jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS update_frequency text,
  ADD COLUMN IF NOT EXISTS historical_depth text,
  ADD COLUMN IF NOT EXISTS access_limits text;

-- 2. Permit facts on opportunities. Permit construction value is stored separately
--    from C4 potential revenue and must never be conflated with it.
ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS source_record_id text,
  ADD COLUMN IF NOT EXISTS source_agency text,
  ADD COLUMN IF NOT EXISTS source_dataset text,
  ADD COLUMN IF NOT EXISTS source_market text,
  ADD COLUMN IF NOT EXISTS source_retrieved_at timestamptz,
  ADD COLUMN IF NOT EXISTS permit_number text,
  ADD COLUMN IF NOT EXISTS permit_type text,
  ADD COLUMN IF NOT EXISTS permit_status text,
  ADD COLUMN IF NOT EXISTS permit_valuation numeric,
  ADD COLUMN IF NOT EXISTS permit_applied_date date,
  ADD COLUMN IF NOT EXISTS permit_filed_date date,
  ADD COLUMN IF NOT EXISTS permit_issued_date date,
  ADD COLUMN IF NOT EXISTS permit_last_update date,
  ADD COLUMN IF NOT EXISTS permit_relevance text,      -- HIGH | MEDIUM | LOW | NOT_RELEVANT
  ADD COLUMN IF NOT EXISTS permit_category text;

CREATE INDEX IF NOT EXISTS opportunities_source_market_idx ON public.opportunities (source_market);
CREATE INDEX IF NOT EXISTS opportunities_permit_relevance_idx ON public.opportunities (permit_relevance);

-- 3. Evidence rows carry the permit facts they came from.
ALTER TABLE public.opportunity_signals
  ADD COLUMN IF NOT EXISTS source_agency text,
  ADD COLUMN IF NOT EXISTS source_dataset text,
  ADD COLUMN IF NOT EXISTS permit_status text,
  ADD COLUMN IF NOT EXISTS permit_valuation numeric,
  ADD COLUMN IF NOT EXISTS relevance text,
  ADD COLUMN IF NOT EXISTS retrieved_at timestamptz DEFAULT now();

-- 4. Project participants extracted from public records. Never invented:
--    every row keeps the source field it came from and a match confidence.
CREATE TABLE IF NOT EXISTS public.opportunity_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid REFERENCES public.opportunities(id) ON DELETE CASCADE,
  role text NOT NULL,                  -- owner | applicant | architect | engineer | contractor | expeditor | developer | other
  name text NOT NULL,
  normalized_name text NOT NULL,
  source_field text,
  source text,
  confidence text NOT NULL DEFAULT 'MEDIUM',  -- HIGH | MEDIUM | LOW
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (opportunity_id, role, normalized_name)
);
CREATE INDEX IF NOT EXISTS participants_normalized_idx ON public.opportunity_participants (normalized_name);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.opportunity_participants TO authenticated;
GRANT ALL ON public.opportunity_participants TO service_role;
ALTER TABLE public.opportunity_participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff all" ON public.opportunity_participants FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff'))
  WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff'));

-- 5. Sync run log: per-source validation and data-quality reporting.
CREATE TABLE IF NOT EXISTS public.permit_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_slug text NOT NULL,
  market text,
  agency text,
  dataset text,
  window_days integer,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  records_examined integer NOT NULL DEFAULT 0,
  relevant integer NOT NULL DEFAULT 0,
  high integer NOT NULL DEFAULT 0,
  medium integer NOT NULL DEFAULT 0,
  low integer NOT NULL DEFAULT 0,
  not_relevant integer NOT NULL DEFAULT 0,
  created integer NOT NULL DEFAULT 0,
  enriched integer NOT NULL DEFAULT 0,
  quality jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text,
  dry_run boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS permit_runs_source_idx ON public.permit_sync_runs (source_slug, started_at DESC);
GRANT SELECT ON public.permit_sync_runs TO authenticated;
GRANT ALL ON public.permit_sync_runs TO service_role;
ALTER TABLE public.permit_sync_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read" ON public.permit_sync_runs FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'staff'));

-- 6. Source registry rows for the five core markets. Connection status reflects
--    what was actually verified; nothing is fabricated.
INSERT INTO public.opportunity_sources
  (slug, name, category, provider_kind, status, requires_paid_plan, market, adapter, agency, dataset, endpoint,
   record_url_template, cursor_field, update_frequency, historical_depth, access_limits, field_availability, notes)
VALUES
  ('miami-city-building-permits', 'City of Miami — Building Permits Since 2014', 'permits', 'open_dataset', 'CONNECTED', false,
   'Miami', 'arcgis', 'City of Miami, Dept. of Innovation & Technology (GIS)', 'Building Permits Since 2014',
   'https://services1.arcgis.com/CvuPhqcTQpZPT9qY/arcgis/rest/services/Building_Permits_Since_2014/FeatureServer/0',
   'https://datahub-miamigis.opendata.arcgis.com/datasets/MiamiGIS::building-permits-since-2014', 'IssuedDate',
   'Daily (ArcGIS Hub feed)', 'Since 2014', 'No key required; 2,000 records per request, paginate with resultOffset',
   '{"address":true,"description":true,"square_feet":true,"valuation":true,"owner":false,"architect":false,"contractor":true,"status":true}'::jsonb,
   'ScopeofWork + WorkItems give usable descriptions; TotalSQFT/RemSQFT give real square footage; CompanyName is the permit company (usually contractor).'),
  ('nyc-dob-permit-issuance', 'NYC DOB — Permit Issuance', 'permits', 'open_dataset', 'AVAILABLE', false,
   'New York', 'socrata', 'NYC Department of Buildings', 'DOB Permit Issuance (ipu4-2q9a)',
   'https://data.cityofnewyork.us/resource/ipu4-2q9a.json',
   'https://data.cityofnewyork.us/d/ipu4-2q9a', 'issuance_date',
   'Daily', 'Since 1989', 'App token recommended above ~1,000 requests/hour; 50,000 rows per page',
   '{"address":true,"description":true,"square_feet":false,"valuation":false,"owner":true,"architect":false,"contractor":true,"status":true}'::jsonb,
   'Permit type / work type codes replace free-text descriptions. Owner and permittee business names present. Adapter implemented; verify reachability before relying on it.'),
  ('nyc-dob-job-filings', 'NYC DOB NOW — Job Application Filings', 'permits', 'open_dataset', 'AVAILABLE', false,
   'New York', 'socrata', 'NYC Department of Buildings', 'DOB Job Application Filings (w9ak-ipjd)',
   'https://data.cityofnewyork.us/resource/w9ak-ipjd.json',
   'https://data.cityofnewyork.us/d/w9ak-ipjd', 'pre__filing_date',
   'Daily', 'Since 1990s', 'App token recommended; 50,000 rows per page',
   '{"address":true,"description":true,"square_feet":true,"valuation":true,"owner":true,"architect":true,"contractor":true,"status":true}'::jsonb,
   'Richest free source for design-team identification: job description, existing/proposed floor area, initial cost, owner and applicant professional.'),
  ('la-city-building-permits', 'City of Los Angeles — Building and Safety Permit Information', 'permits', 'open_dataset', 'AVAILABLE', false,
   'Los Angeles', 'socrata', 'LA Department of Building and Safety', 'Building and Safety Permit Information',
   'https://data.lacity.org/resource/yv23-pmwf.json',
   'https://data.lacity.org/d/yv23-pmwf', 'issue_date',
   'Daily / weekly depending on dataset', 'Since 2013', 'App token recommended; Socrata paging limits',
   '{"address":true,"description":true,"square_feet":true,"valuation":true,"owner":false,"architect":false,"contractor":true,"status":true}'::jsonb,
   'Work description, valuation and floor area present. Adapter implemented; verify reachability before relying on it.'),
  ('harris-county-permits', 'Harris County Permit Office — Issued Permits', 'permits', 'public_api', 'CONNECTED', false,
   'Houston', 'arcgis', 'Harris County Engineering / Permit Office', 'Permits view (ePermits_Report)',
   'https://www.gis.hctx.net/arcgishcpid/rest/services/Permits/ePermits_Report/FeatureServer/0',
   'https://www.gis.hctx.net/arcgishcpid/rest/services/Permits/ePermits_Report/FeatureServer/0', 'ISSUEDDATE',
   'Not documented', 'Since 2019', 'No key required; 10,000 records per request',
   '{"address":true,"description":true,"square_feet":false,"valuation":false,"owner":false,"architect":false,"contractor":false,"status":true}'::jsonb,
   'Covers unincorporated Harris County, not City of Houston proper. No square footage, no valuation, no project participants — weak signal quality.'),
  ('houston-city-permits', 'City of Houston — Permit Reports', 'permits', 'open_dataset', 'NOT_CONNECTED', false,
   'Houston', 'csv', 'Houston Permitting Center / Planning & Development', 'Weekly development reports',
   NULL, 'https://www.houstontx.gov/planning/DevelopRegs/dev_reports.html', NULL,
   'Weekly', 'Summary only', 'No record-level API; published as weekly report documents',
   '{"address":false,"description":false,"square_feet":false,"valuation":false,"owner":false,"architect":false,"contractor":false,"status":false}'::jsonb,
   'LIVE SOURCE NOT YET CONNECTED — City of Houston publishes aggregate weekly reports, not record-level open data.'),
  ('atlanta-building-permits', 'City of Atlanta — Building Permits', 'permits', 'open_dataset', 'NOT_CONNECTED', false,
   'Atlanta', 'csv', 'City of Atlanta Department of City Planning', 'All Building Permits 2019-2024 (static CSV)',
   NULL, 'https://dpcd-coaplangis.opendata.arcgis.com/datasets/coaplangis::all-building-permits-2019-2024', NULL,
   'Not updated since Aug 2024', '2019-2024', 'Static CSV export only; live records sit behind the Accela citizen portal',
   '{"address":true,"description":true,"square_feet":false,"valuation":true,"owner":false,"architect":false,"contractor":true,"status":true}'::jsonb,
   'LIVE SOURCE NOT YET CONNECTED — the open-data CSV stops in 2024 and the live Accela portal offers no public API.'),
  ('miami-dade-permits', 'Miami-Dade County — Permits', 'permits', 'open_dataset', 'NOT_CONNECTED', false,
   'Miami', 'csv', 'Miami-Dade Regulatory and Economic Resources', 'County permit records', NULL, NULL, NULL,
   'Not documented', 'Not documented', 'No record-level open API located',
   '{}'::jsonb,
   'LIVE SOURCE NOT YET CONNECTED — county-wide records beyond City of Miami are not published as an open API.')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name, status = EXCLUDED.status, market = EXCLUDED.market, adapter = EXCLUDED.adapter,
  agency = EXCLUDED.agency, dataset = EXCLUDED.dataset, endpoint = EXCLUDED.endpoint,
  record_url_template = EXCLUDED.record_url_template, cursor_field = EXCLUDED.cursor_field,
  update_frequency = EXCLUDED.update_frequency, historical_depth = EXCLUDED.historical_depth,
  access_limits = EXCLUDED.access_limits, field_availability = EXCLUDED.field_availability, notes = EXCLUDED.notes;