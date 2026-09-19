ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS landing_page text,
  ADD COLUMN IF NOT EXISTS campaign_slug text,
  ADD COLUMN IF NOT EXISTS campaign_id text,
  ADD COLUMN IF NOT EXISTS session_id text,
  ADD COLUMN IF NOT EXISTS existing_client boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS priority text,
  ADD COLUMN IF NOT EXISTS priority_score numeric,
  ADD COLUMN IF NOT EXISTS priority_reasons text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cross_sell text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS contact_captured_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS leads_campaign_slug_idx ON public.leads (campaign_slug);
CREATE INDEX IF NOT EXISTS leads_session_idx ON public.leads (session_id);

ALTER TABLE public.funnel_events
  ADD COLUMN IF NOT EXISTS lead_reference text,
  ADD COLUMN IF NOT EXISTS landing_page text,
  ADD COLUMN IF NOT EXISTS campaign_slug text;

CREATE INDEX IF NOT EXISTS funnel_events_reference_idx ON public.funnel_events (lead_reference);
CREATE INDEX IF NOT EXISTS funnel_events_event_idx ON public.funnel_events (event);

INSERT INTO public.settings (key, value, description) VALUES
  ('scheduling_provider', to_jsonb(''::text), 'Scheduling provider name. Blank = none connected.'),
  ('scheduling_url', to_jsonb(''::text), 'Public booking URL for Schedule Project Review. Blank = fall back to email request.'),
  ('scheduling_fallback_email', to_jsonb('chris@consultc4.com'::text), 'Email used for project-review requests while no scheduling provider is connected.'),
  ('lead_priority_high_threshold', to_jsonb(60), 'Internal lead-priority score at or above which a lead is HIGH.'),
  ('lead_priority_medium_threshold', to_jsonb(35), 'Internal lead-priority score at or above which a lead is MEDIUM.')
ON CONFLICT (key) DO NOTHING;