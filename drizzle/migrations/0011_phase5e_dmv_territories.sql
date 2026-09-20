-- Phase 5E: admin-configurable C4 service territories + territory rule results on
-- properties, and official-geometry storage for properties whose source publishes it.

CREATE TABLE public.service_territories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  market text,
  base_city text,
  center_latitude numeric NOT NULL,
  center_longitude numeric NOT NULL,
  radius_miles numeric NOT NULL DEFAULT 50,
  capture_tier text NOT NULL DEFAULT 'COVERED',
  technician text,
  active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_territories TO authenticated;
GRANT ALL ON public.service_territories TO service_role;
ALTER TABLE public.service_territories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage service territories" ON public.service_territories
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));

CREATE TRIGGER service_territories_touch BEFORE UPDATE ON public.service_territories
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- TERRITORY_RULE_MATCH is a rule outcome, never asserted as absolute geographic truth.
ALTER TABLE public.intel_properties
  ADD COLUMN IF NOT EXISTS territory_id uuid REFERENCES public.service_territories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS territory_rule_result text NOT NULL DEFAULT 'UNDETERMINED',
  ADD COLUMN IF NOT EXISTS territory_capture_tier text NOT NULL DEFAULT 'UNDETERMINED',
  ADD COLUMN IF NOT EXISTS territory_distance_miles numeric,
  ADD COLUMN IF NOT EXISTS territory_evaluated_at timestamptz,
  ADD COLUMN IF NOT EXISTS geometry jsonb,
  ADD COLUMN IF NOT EXISTS geometry_type text,
  ADD COLUMN IF NOT EXISTS geometry_source text;

CREATE INDEX IF NOT EXISTS intel_properties_territory_idx ON public.intel_properties (territory_id);
CREATE INDEX IF NOT EXISTS intel_properties_apn_idx ON public.intel_properties (parcel_apn);
