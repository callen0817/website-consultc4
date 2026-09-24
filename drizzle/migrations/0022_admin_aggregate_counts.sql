CREATE OR REPLACE FUNCTION public.permit_intel_stats()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH p AS (SELECT * FROM opportunities WHERE permit_relevance IS NOT NULL),
  tally AS (
    SELECT dim, k, count(*) n FROM (
      SELECT 'markets' dim, source_market k FROM p
      UNION ALL SELECT 'categories', replace(permit_category, '-', ' ') FROM p
      UNION ALL SELECT 'services', recommended_service FROM p
      UNION ALL SELECT 'statuses', permit_status FROM p
    ) x WHERE k IS NOT NULL GROUP BY dim, k
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM p),
    'high', (SELECT count(*) FROM p WHERE permit_relevance = 'HIGH'),
    'fresh', (SELECT count(*) FROM p WHERE created_at > now() - interval '7 days'),
    'value', (SELECT coalesce(sum(permit_valuation), 0) FROM p),
    'withSf', (SELECT count(*) FROM p WHERE square_feet IS NOT NULL),
    'markets', (SELECT coalesce(jsonb_agg(jsonb_build_array(k, n) ORDER BY n DESC), '[]') FROM tally WHERE dim = 'markets'),
    'categories', (SELECT coalesce(jsonb_agg(jsonb_build_array(k, n) ORDER BY n DESC), '[]') FROM tally WHERE dim = 'categories'),
    'services', (SELECT coalesce(jsonb_agg(jsonb_build_array(k, n) ORDER BY n DESC), '[]') FROM tally WHERE dim = 'services'),
    'statuses', (SELECT coalesce(jsonb_agg(jsonb_build_array(k, n) ORDER BY n DESC), '[]') FROM tally WHERE dim = 'statuses'),
    'repeatOrgs', (SELECT coalesce(jsonb_agg(jsonb_build_array(company, n) ORDER BY n DESC), '[]') FROM (
        SELECT company, count(*) n FROM p WHERE company IS NOT NULL GROUP BY company HAVING count(*) > 1 ORDER BY count(*) DESC LIMIT 12) r),
    'top', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]') FROM (
        SELECT id, title, permit_category, source_market, recommended_service, square_feet, permit_valuation, permit_status, permit_relevance
        FROM p ORDER BY CASE permit_relevance WHEN 'HIGH' THEN 3 WHEN 'MEDIUM' THEN 2 WHEN 'LOW' THEN 1 ELSE 0 END DESC,
          coalesce(square_feet, 0) DESC, coalesce(permit_valuation, 0) DESC LIMIT 10) t)
  )
$$;

CREATE OR REPLACE FUNCTION public.work_queue_counts()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'total', count(*),
    'highPriority', count(*) FILTER (WHERE priority = 'HIGH' AND actionability = 'ACTIONABLE'),
    'actionable', count(*) FILTER (WHERE actionability = 'ACTIONABLE'),
    'needsReview', count(*) FILTER (WHERE actionability = 'NEEDS_REVIEW'),
    'notActionable', count(*) FILTER (WHERE actionability = 'NOT_ACTIONABLE'),
    'unqualified', count(*) FILTER (WHERE actionability IS NULL),
    'deadlinesThisWeek', count(*) FILTER (WHERE action_timing IN ('OVERDUE','TODAY','NEXT_3_DAYS','NEXT_7_DAYS')),
    'draftsToReview', count(*) FILTER (WHERE draft_status IN ('DRAFT_READY','C4_REVIEW')),
    'readyToSend', count(*) FILTER (WHERE draft_status IN ('APPROVED','READY_TO_SEND')),
    'needsContact', count(*) FILTER (WHERE next_action = 'FIND_CONTACT'),
    'needsPricingInfo', count(*) FILTER (WHERE pricing_status = 'NEEDS_INFORMATION'),
    'replies', count(*) FILTER (WHERE funnel_stage = 'REPLIED'),
    'outdated', count(*) FILTER (WHERE action_package_outdated),
    'pending', count(*) FILTER (WHERE qualification_pending AND outreach_status <> 'NOT_INTERESTED'),
    'markets', (SELECT coalesce(jsonb_agg(DISTINCT source_market ORDER BY source_market), '[]') FROM opportunities WHERE source_market IS NOT NULL AND NOT is_demo),
    'services', (SELECT coalesce(jsonb_agg(DISTINCT recommended_service ORDER BY recommended_service), '[]') FROM opportunities WHERE recommended_service IS NOT NULL AND NOT is_demo)
  ) FROM opportunities WHERE NOT is_demo
$$;

CREATE OR REPLACE FUNCTION public.performance_report(_include_test boolean DEFAULT false)
RETURNS TABLE(dimension text, bucket text, opportunities bigint, actionable bigint, contacted bigint, replied bigint, proposals bigint, won bigint, lost bigint, revenue numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH oc AS (
    SELECT opportunity_id id,
      bool_or(stage = 'CONTACTED') c, bool_or(stage = 'REPLIED') r, bool_or(stage = 'PROPOSAL') p,
      bool_or(stage = 'WON') w, bool_or(stage = 'LOST') l,
      max(CASE WHEN stage = 'WON' THEN revenue END) rev
    FROM opportunity_outcomes WHERE opportunity_id IS NOT NULL AND (_include_test OR NOT coalesce(is_test, false))
    GROUP BY opportunity_id
  ), o AS (
    SELECT o.*, coalesce(oc.c, false) c, coalesce(oc.r, false) r, coalesce(oc.p, false) p, coalesce(oc.w, false) w, coalesce(oc.l, false) l, coalesce(oc.rev, 0) rev
    FROM opportunities o LEFT JOIN oc ON oc.id = o.id WHERE NOT o.is_demo
  ), d AS (
    SELECT 'source' dim, coalesce(nullif(source, ''), 'Unattributed') b, * FROM o
    UNION ALL SELECT 'market', coalesce(nullif(source_market, ''), 'Unattributed'), * FROM o
    UNION ALL SELECT 'service', coalesce(nullif(recommended_service, ''), 'Unattributed'), * FROM o
    UNION ALL SELECT 'evidence', CASE WHEN permit_relevance IS NOT NULL THEN 'Permit record' WHEN notice_id IS NOT NULL THEN 'Federal notice' ELSE 'Inbound / import' END, * FROM o
  )
  SELECT dim, b, count(*), count(*) FILTER (WHERE actionability = 'ACTIONABLE'), count(*) FILTER (WHERE c), count(*) FILTER (WHERE r),
    count(*) FILTER (WHERE p), count(*) FILTER (WHERE w), count(*) FILTER (WHERE l), sum(rev)
  FROM d GROUP BY dim, b ORDER BY dim, count(*) DESC
$$;

CREATE OR REPLACE FUNCTION public.territory_coverage()
RETURNS TABLE(territory_id uuid, territory_rule_result text, territory_capture_tier text, count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT territory_id, territory_rule_result::text, territory_capture_tier::text, count(*)
  FROM intel_properties GROUP BY 1, 2, 3 ORDER BY 4 DESC
$$;

GRANT EXECUTE ON FUNCTION public.permit_intel_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.work_queue_counts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.performance_report(boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.territory_coverage() TO authenticated;