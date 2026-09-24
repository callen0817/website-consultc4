CREATE OR REPLACE FUNCTION public.opportunity_filter_options()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'sources', (SELECT coalesce(jsonb_agg(DISTINCT source ORDER BY source), '[]') FROM opportunities WHERE source IS NOT NULL),
    'markets', (SELECT coalesce(jsonb_agg(DISTINCT m ORDER BY m), '[]') FROM (SELECT coalesce(coverage_market, city) m FROM opportunities) x WHERE m IS NOT NULL),
    'services', (SELECT coalesce(jsonb_agg(DISTINCT s ORDER BY s), '[]') FROM opportunities, unnest(recommended_services) s),
    'noticeTypes', (SELECT coalesce(jsonb_agg(DISTINCT notice_type ORDER BY notice_type), '[]') FROM opportunities WHERE notice_type IS NOT NULL),
    'setAsides', (SELECT coalesce(jsonb_agg(DISTINCT set_aside ORDER BY set_aside), '[]') FROM opportunities WHERE set_aside IS NOT NULL)
  )
$$;
GRANT EXECUTE ON FUNCTION public.opportunity_filter_options() TO authenticated;