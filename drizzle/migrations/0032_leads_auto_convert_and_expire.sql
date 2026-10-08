ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS status_changed_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.touch_lead_status_changed()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN NEW.status_changed_at := now(); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS t_leads_status_changed ON public.leads;
CREATE TRIGGER t_leads_status_changed BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.touch_lead_status_changed();

CREATE OR REPLACE FUNCTION public.convert_sent_opportunity_to_lead()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE lid uuid;
BEGIN
  IF NEW.outreach_sent_at IS NULL OR OLD.outreach_sent_at IS NOT NULL OR NEW.promoted_lead_id IS NOT NULL OR NEW.is_demo THEN
    RETURN NEW;
  END IF;
  BEGIN
    INSERT INTO public.leads (reference, status, client_name, company_name, email, phone, project_type, deliverables,
      size_value, size_unit, size_unknown, address, city, state, country, recommended_equipment, recommended_method,
      estimate_low, estimate_high, location_review_required, lead_source, campaign, campaign_slug,
      utm_source, utm_medium, utm_campaign, utm_content, existing_client, priority, priority_score, priority_reasons, notes)
    VALUES ('C4-' || to_char(now(), 'YYMM') || '-' || upper(substr(md5(NEW.id::text || clock_timestamp()::text), 1, 5)),
      'NEW', NEW.contact_name, NEW.company, NEW.email, NEW.phone, NEW.detected_project_type, '{}',
      coalesce(NEW.square_feet, NEW.acres), CASE WHEN NEW.square_feet IS NOT NULL THEN 'sf' WHEN NEW.acres IS NOT NULL THEN 'acres' END,
      NEW.square_feet IS NULL AND NEW.acres IS NULL, NEW.address, NEW.city, NEW.state, NEW.country,
      NEW.recommended_equipment, NEW.recommended_service, NEW.potential_value_low, NEW.potential_value_high,
      coalesce(NEW.coverage_status = 'REVIEW_REQUIRED', false), 'Outbound opportunity', NEW.campaign_slug, NEW.campaign_slug,
      'outbound', 'email', NEW.campaign_slug, NEW.utm_content, coalesce(NEW.existing_client, false), NEW.priority,
      NEW.priority_score, NEW.priority_reasons,
      nullif(concat_ws(E'\n', NEW.notes, CASE WHEN NEW.trigger IS NOT NULL THEN 'Trigger: ' || NEW.trigger END), ''))
    RETURNING id INTO lid;
    NEW.promoted_lead_id := lid; NEW.lead_id := lid; NEW.promoted_at := now(); NEW.stage := 'PROMOTED';
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'lead conversion failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS t_opportunities_sent_to_lead ON public.opportunities;
CREATE TRIGGER t_opportunities_sent_to_lead BEFORE UPDATE OF outreach_sent_at ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.convert_sent_opportunity_to_lead();

CREATE OR REPLACE FUNCTION public.expire_stale_leads()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
  UPDATE public.leads SET status = 'LOST'
  WHERE status NOT IN ('WON','LOST','ACTIVE','COMPLETE','ARCHIVED')
    AND status_changed_at < now() - interval '14 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.expire_stale_leads() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('c4-expire-stale-leads', '30 8 * * *', 'SELECT public.expire_stale_leads()');