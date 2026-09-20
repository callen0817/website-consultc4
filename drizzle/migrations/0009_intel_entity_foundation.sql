-- Phase 5A: entity/relationship foundation for multi-source acquisition intelligence.
-- Additive only. No existing table is dropped, renamed or retyped.

CREATE OR REPLACE FUNCTION public.intel_norm(t text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(btrim(regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', ' ', 'g')), '')
$$;

CREATE OR REPLACE FUNCTION public.intel_norm_company(t text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(btrim(regexp_replace(
    regexp_replace(
      regexp_replace(lower(coalesce(t, '')), '&', ' and ', 'g'),
      '\y(llc|l l c|inc|incorporated|corp|corporation|co|company|ltd|limited|lp|llp|plc|the)\y', ' ', 'g'),
    '[^a-z0-9]+', ' ', 'g')), '')
$$;

-- PROPERTY ------------------------------------------------------------------
CREATE TABLE public.intel_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  normalized_address text NOT NULL,
  source_address text,
  street text,
  city text,
  state text,
  postal_code text,
  country text,
  latitude numeric,
  longitude numeric,
  parcel_apn text,
  property_type text,
  building_sf numeric,
  lot_acres numeric,
  year_built integer,
  source_confidence text NOT NULL DEFAULT 'MEDIUM',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_properties_norm_key ON public.intel_properties (normalized_address);
CREATE INDEX intel_properties_parcel_idx ON public.intel_properties (parcel_apn);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_properties TO authenticated;
GRANT ALL ON public.intel_properties TO service_role;
ALTER TABLE public.intel_properties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage properties" ON public.intel_properties FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

-- PROJECT -------------------------------------------------------------------
CREATE TABLE public.intel_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid REFERENCES public.intel_properties(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  project_type text,
  status text,
  known_sf numeric,
  known_acres numeric,
  known_construction_value numeric,
  start_date date,
  filing_date date,
  permit_applied_date date,
  permit_issued_date date,
  solicitation_date date,
  external_ref text,
  service_delivery_type text NOT NULL DEFAULT 'PHYSICAL_CAPTURE',
  source_confidence text NOT NULL DEFAULT 'MEDIUM',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_projects_ref_key ON public.intel_projects (coalesce(property_id::text, 'none'), external_ref) WHERE external_ref IS NOT NULL;
CREATE INDEX intel_projects_property_idx ON public.intel_projects (property_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_projects TO authenticated;
GRANT ALL ON public.intel_projects TO service_role;
ALTER TABLE public.intel_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage intel projects" ON public.intel_projects FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

-- COMPANY -------------------------------------------------------------------
CREATE TABLE public.intel_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_name text NOT NULL,
  normalized_name text NOT NULL,
  company_type text,
  website text,
  business_address text,
  city text,
  state text,
  country text,
  phone text,
  email text,
  source_confidence text NOT NULL DEFAULT 'MEDIUM',
  review_required boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_companies_norm_key ON public.intel_companies (normalized_name);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_companies TO authenticated;
GRANT ALL ON public.intel_companies TO service_role;
ALTER TABLE public.intel_companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage intel companies" ON public.intel_companies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

CREATE TABLE public.intel_company_aliases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.intel_companies(id) ON DELETE CASCADE,
  alias text NOT NULL,
  normalized_alias text NOT NULL,
  source text,
  confidence text NOT NULL DEFAULT 'MEDIUM',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_company_aliases_key ON public.intel_company_aliases (company_id, normalized_alias);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_company_aliases TO authenticated;
GRANT ALL ON public.intel_company_aliases TO service_role;
ALTER TABLE public.intel_company_aliases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage company aliases" ON public.intel_company_aliases FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

-- CONTACT -------------------------------------------------------------------
CREATE TABLE public.intel_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.intel_companies(id) ON DELETE CASCADE,
  full_name text,
  title text,
  email text,
  phone text,
  source text,
  source_url text,
  confidence text NOT NULL DEFAULT 'MEDIUM',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_contacts TO authenticated;
GRANT ALL ON public.intel_contacts TO service_role;
ALTER TABLE public.intel_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage intel contacts" ON public.intel_contacts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

-- EVENT ---------------------------------------------------------------------
CREATE TABLE public.intel_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  official_name text,
  source text,
  source_event_id text,
  source_url text,
  starts_at timestamptz,
  ends_at timestamptz,
  affected_jurisdictions jsonb NOT NULL DEFAULT '[]'::jsonb,
  geometry_note text,
  severity text,
  magnitude numeric,
  declaration_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_events_source_key ON public.intel_events (source, source_event_id) WHERE source_event_id IS NOT NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_events TO authenticated;
GRANT ALL ON public.intel_events TO service_role;
ALTER TABLE public.intel_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage intel events" ON public.intel_events FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

-- RELATIONSHIPS -------------------------------------------------------------
CREATE TABLE public.intel_project_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.intel_projects(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.intel_companies(id) ON DELETE CASCADE,
  role text NOT NULL,
  source text,
  source_field text,
  source_record text,
  confidence text NOT NULL DEFAULT 'MEDIUM',
  link_method text NOT NULL DEFAULT 'AUTOMATIC',
  review_required boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_project_companies_key ON public.intel_project_companies (project_id, company_id, role);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_project_companies TO authenticated;
GRANT ALL ON public.intel_project_companies TO service_role;
ALTER TABLE public.intel_project_companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage project companies" ON public.intel_project_companies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

CREATE TABLE public.intel_event_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.intel_events(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES public.intel_properties(id) ON DELETE CASCADE,
  exposure_basis text,
  evidence text,
  confidence text NOT NULL DEFAULT 'MEDIUM',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_event_properties_key ON public.intel_event_properties (event_id, property_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_event_properties TO authenticated;
GRANT ALL ON public.intel_event_properties TO service_role;
ALTER TABLE public.intel_event_properties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage event properties" ON public.intel_event_properties FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

CREATE TABLE public.intel_signal_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  signal_id uuid NOT NULL REFERENCES public.opportunity_signals(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('PROPERTY', 'PROJECT', 'COMPANY', 'EVENT')),
  entity_id uuid NOT NULL,
  relationship text NOT NULL,
  match_basis text,
  confidence text NOT NULL DEFAULT 'MEDIUM',
  link_method text NOT NULL DEFAULT 'AUTOMATIC',
  source text,
  source_record text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX intel_signal_links_key ON public.intel_signal_links (signal_id, entity_type, entity_id, relationship);
CREATE INDEX intel_signal_links_entity_idx ON public.intel_signal_links (entity_type, entity_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_signal_links TO authenticated;
GRANT ALL ON public.intel_signal_links TO service_role;
ALTER TABLE public.intel_signal_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage signal links" ON public.intel_signal_links FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

CREATE TABLE public.intel_identity_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid,
  candidate_id uuid,
  reason text NOT NULL,
  detail text,
  status text NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intel_identity_reviews TO authenticated;
GRANT ALL ON public.intel_identity_reviews TO service_role;
ALTER TABLE public.intel_identity_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage identity reviews" ON public.intel_identity_reviews FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

-- SIGNAL + OPPORTUNITY ADDITIONS --------------------------------------------
ALTER TABLE public.opportunity_signals
  ADD COLUMN IF NOT EXISTS signal_type text,
  ADD COLUMN IF NOT EXISTS intent_strength text,
  ADD COLUMN IF NOT EXISTS signal_date date;

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS intel_property_id uuid REFERENCES public.intel_properties(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS intel_project_id uuid REFERENCES public.intel_projects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS intel_company_id uuid REFERENCES public.intel_companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_delivery_type text;

-- FRESHNESS + ACCOUNT METRIC VIEWS ------------------------------------------
CREATE OR REPLACE VIEW public.intel_signal_freshness AS
SELECT s.id AS signal_id,
       s.opportunity_id,
       s.signal_type,
       s.intent_strength,
       coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date) AS effective_date,
       (current_date - coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date)) AS age_days,
       CASE
         WHEN coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date) IS NULL THEN 'UNKNOWN'
         WHEN (current_date - coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date)) <= 7 THEN '0-7'
         WHEN (current_date - coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date)) <= 30 THEN '8-30'
         WHEN (current_date - coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date)) <= 90 THEN '31-90'
         WHEN (current_date - coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date)) <= 180 THEN '91-180'
         ELSE '180+'
       END AS freshness_bucket
FROM public.opportunity_signals s;
GRANT SELECT ON public.intel_signal_freshness TO authenticated;
GRANT ALL ON public.intel_signal_freshness TO service_role;

CREATE OR REPLACE VIEW public.intel_company_metrics AS
SELECT c.id AS company_id,
       c.canonical_name,
       c.company_type,
       count(DISTINCT pc.project_id) AS projects_lifetime,
       count(DISTINCT pc.project_id) FILTER (
         WHERE coalesce(p.permit_issued_date, p.filing_date, p.permit_applied_date, p.start_date) >= current_date - 30
       ) AS projects_last_30,
       count(DISTINCT pc.project_id) FILTER (
         WHERE coalesce(p.permit_issued_date, p.filing_date, p.permit_applied_date, p.start_date) >= current_date - 90
       ) AS projects_last_90,
       count(DISTINCT prop.state) AS markets,
       array_remove(array_agg(DISTINCT prop.state), NULL) AS states,
       array_remove(array_agg(DISTINCT p.project_type), NULL) AS project_types,
       array_remove(array_agg(DISTINCT o.recommended_service), NULL) AS likely_services,
       max(coalesce(p.permit_issued_date, p.filing_date, p.permit_applied_date, p.start_date)) AS most_recent_signal_date,
       count(DISTINCT sl.signal_id) FILTER (WHERE s.intent_strength = 'DIRECT') AS direct_signals,
       count(DISTINCT sl.signal_id) FILTER (WHERE s.intent_strength = 'STRONG SIGNAL') AS strong_signals,
       coalesce(sum(DISTINCT p.known_construction_value), 0) AS known_construction_value_total
FROM public.intel_companies c
LEFT JOIN public.intel_project_companies pc ON pc.company_id = c.id
LEFT JOIN public.intel_projects p ON p.id = pc.project_id
LEFT JOIN public.intel_properties prop ON prop.id = p.property_id
LEFT JOIN public.opportunities o ON o.intel_project_id = p.id
LEFT JOIN public.intel_signal_links sl ON sl.entity_type = 'COMPANY' AND sl.entity_id = c.id
LEFT JOIN public.opportunity_signals s ON s.id = sl.signal_id
GROUP BY c.id, c.canonical_name, c.company_type;
GRANT SELECT ON public.intel_company_metrics TO authenticated;
GRANT ALL ON public.intel_company_metrics TO service_role;

-- BACKFILL FROM RETAINED PERMIT EVIDENCE ------------------------------------
INSERT INTO public.intel_properties (normalized_address, source_address, city, state, source_confidence)
SELECT DISTINCT ON (public.intel_norm(o.address))
       public.intel_norm(o.address), o.address, o.city, o.state, 'MEDIUM'
FROM public.opportunities o
WHERE o.address IS NOT NULL AND public.intel_norm(o.address) IS NOT NULL
ORDER BY public.intel_norm(o.address), o.created_at
ON CONFLICT (normalized_address) DO NOTHING;

UPDATE public.opportunities o
SET intel_property_id = pr.id
FROM public.intel_properties pr
WHERE pr.normalized_address = public.intel_norm(o.address) AND o.intel_property_id IS NULL;

UPDATE public.intel_properties pr
SET building_sf = agg.sf
FROM (SELECT intel_property_id, max(square_feet) sf FROM public.opportunities
      WHERE square_feet IS NOT NULL AND intel_property_id IS NOT NULL GROUP BY 1) agg
WHERE agg.intel_property_id = pr.id AND pr.building_sf IS NULL;

INSERT INTO public.intel_projects (
  property_id, name, description, project_type, status, known_sf, known_acres,
  known_construction_value, filing_date, permit_applied_date, permit_issued_date,
  external_ref, service_delivery_type, source_confidence)
SELECT o.intel_property_id,
       coalesce(nullif(o.property_name, ''), o.address, o.title),
       o.trigger,
       coalesce(o.permit_category, o.detected_project_type, o.permit_type),
       o.permit_status,
       o.square_feet,
       o.acres,
       o.permit_valuation,
       o.permit_filed_date,
       o.permit_applied_date,
       o.permit_issued_date,
       o.permit_number,
       CASE
         WHEN coalesce(o.recommended_service, '') ILIKE '%point cloud%' THEN 'REMOTE_PRODUCTION'
         WHEN array_to_string(o.recommended_services, ',') ILIKE '%BIM%'
           OR array_to_string(o.recommended_services, ',') ILIKE '%CAD%' THEN 'HYBRID'
         ELSE 'PHYSICAL_CAPTURE'
       END,
       'MEDIUM'
FROM public.opportunities o
WHERE o.permit_number IS NOT NULL AND o.intel_project_id IS NULL
ON CONFLICT DO NOTHING;

UPDATE public.opportunities o
SET intel_project_id = p.id,
    service_delivery_type = coalesce(o.service_delivery_type, p.service_delivery_type)
FROM public.intel_projects p
WHERE p.external_ref = o.permit_number
  AND p.property_id IS NOT DISTINCT FROM o.intel_property_id
  AND o.intel_project_id IS NULL;

-- Companies only where a source record actually names an organisation.
INSERT INTO public.intel_companies (canonical_name, normalized_name, company_type, source_confidence)
SELECT DISTINCT ON (public.intel_norm_company(op.name))
       op.name,
       public.intel_norm_company(op.name),
       CASE op.role WHEN 'contractor' THEN 'general-contractor' ELSE op.role END,
       op.confidence
FROM public.opportunity_participants op
WHERE public.intel_norm_company(op.name) IS NOT NULL
ORDER BY public.intel_norm_company(op.name), op.created_at
ON CONFLICT (normalized_name) DO NOTHING;

INSERT INTO public.intel_company_aliases (company_id, alias, normalized_alias, source, confidence)
SELECT DISTINCT c.id, op.name, public.intel_norm(op.name), op.source, op.confidence
FROM public.opportunity_participants op
JOIN public.intel_companies c ON c.normalized_name = public.intel_norm_company(op.name)
WHERE public.intel_norm(op.name) IS NOT NULL
ON CONFLICT (company_id, normalized_alias) DO NOTHING;

INSERT INTO public.intel_project_companies (project_id, company_id, role, source, source_field, source_record, confidence, link_method)
SELECT DISTINCT p.id, c.id, upper(op.role), op.source, op.source_field, o.permit_number, op.confidence, 'AUTOMATIC'
FROM public.opportunity_participants op
JOIN public.opportunities o ON o.id = op.opportunity_id
JOIN public.intel_projects p ON p.id = o.intel_project_id
JOIN public.intel_companies c ON c.normalized_name = public.intel_norm_company(op.name)
ON CONFLICT (project_id, company_id, role) DO NOTHING;

UPDATE public.opportunities o
SET intel_company_id = pc.company_id
FROM public.intel_project_companies pc
WHERE pc.project_id = o.intel_project_id AND o.intel_company_id IS NULL;

-- Signal provenance: retained evidence classified and linked, never rewritten.
UPDATE public.opportunity_signals s
SET signal_type = coalesce(s.signal_type, 'PERMIT'),
    intent_strength = coalesce(s.intent_strength, CASE WHEN s.relevance = 'LOW' THEN 'PROSPECTING' ELSE 'STRONG SIGNAL' END),
    signal_date = coalesce(s.signal_date, s.trigger_date, s.retrieved_at::date, s.detected_at::date);

INSERT INTO public.intel_signal_links (signal_id, entity_type, entity_id, relationship, match_basis, confidence, source, source_record)
SELECT s.id, 'PROPERTY', o.intel_property_id, 'OCCURS_AT', 'Normalized source address', 'MEDIUM', s.source, s.source_record_id
FROM public.opportunity_signals s
JOIN public.opportunities o ON o.id = s.opportunity_id
WHERE o.intel_property_id IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.intel_signal_links (signal_id, entity_type, entity_id, relationship, match_basis, confidence, source, source_record)
SELECT s.id, 'PROJECT', o.intel_project_id, 'EVIDENCE_FOR', 'Permit record number', 'MEDIUM', s.source, s.source_record_id
FROM public.opportunity_signals s
JOIN public.opportunities o ON o.id = s.opportunity_id
WHERE o.intel_project_id IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.intel_signal_links (signal_id, entity_type, entity_id, relationship, match_basis, confidence, source, source_record)
SELECT DISTINCT s.id, 'COMPANY', pc.company_id, 'NAMES_COMPANY', 'Organisation named in source record', 'MEDIUM', s.source, s.source_record_id
FROM public.opportunity_signals s
JOIN public.opportunities o ON o.id = s.opportunity_id
JOIN public.intel_project_companies pc ON pc.project_id = o.intel_project_id
ON CONFLICT DO NOTHING;

-- Conservative identity review: near-identical company names are never auto-merged.
INSERT INTO public.intel_identity_reviews (entity_type, entity_id, candidate_id, reason, detail)
SELECT 'COMPANY', a.id, b.id, 'SIMILAR_NAME_NOT_MERGED',
       a.canonical_name || ' vs ' || b.canonical_name
FROM public.intel_companies a
JOIN public.intel_companies b
  ON a.id < b.id
 AND length(a.normalized_name) >= 8
 AND (b.normalized_name LIKE a.normalized_name || ' %' OR a.normalized_name LIKE b.normalized_name || ' %');
