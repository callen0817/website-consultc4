ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS pricing_mode text,
  ADD COLUMN IF NOT EXISTS pricing_geo_minimum numeric,
  ADD COLUMN IF NOT EXISTS pricing_production numeric,
  ADD COLUMN IF NOT EXISTS pricing_processing numeric,
  ADD COLUMN IF NOT EXISTS pricing_calculated numeric,
  ADD COLUMN IF NOT EXISTS pricing_formula text,
  ADD COLUMN IF NOT EXISTS pricing_review_flags text[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.leads.pricing_mode IS 'Primary pricing mode selected by the C4 pricing engine (LIDAR_CAPTURE_SF, SCAN_TO_BIM_SF, ...). Admin-only audit field.';
COMMENT ON COLUMN public.leads.pricing_formula IS 'Human-readable formula used to reach the calculated customer price. Admin-only audit field.';