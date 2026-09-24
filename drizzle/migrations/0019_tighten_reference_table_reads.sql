DROP POLICY IF EXISTS "ls read" ON public.lead_sources;
CREATE POLICY "ls staff read" ON public.lead_sources FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

DROP POLICY IF EXISTS "camp read" ON public.campaigns;
CREATE POLICY "camp staff read" ON public.campaigns FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

DROP POLICY IF EXISTS "svc read" ON public.service_types;
CREATE POLICY "svc staff read" ON public.service_types FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

DROP POLICY IF EXISTS "eq read" ON public.equipment_types;
CREATE POLICY "eq staff read" ON public.equipment_types FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));

DROP POLICY IF EXISTS "pricing auth read" ON public.pricing_rules;
CREATE POLICY "pricing staff read" ON public.pricing_rules FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff') OR (internal_only = false AND active = true));

DROP POLICY IF EXISTS "public settings read" ON public.public_settings;
CREATE POLICY "public settings scheduling read" ON public.public_settings FOR SELECT TO anon, authenticated
  USING (key IN ('scheduling_provider','scheduling_url','scheduling_fallback_email')
         OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'staff'));