drop policy if exists "events public insert" on public.funnel_events;

create policy "events public insert"
on public.funnel_events
for insert
to anon
with check (
  lead_id is null
  and session_id is not null
  and length(session_id) between 8 and 100
  and (event is null or length(event) <= 60)
  and (step is null or length(step) <= 60)
  and (landing_page is null or length(landing_page) <= 300)
  and (landing_variant is null or length(landing_variant) <= 60)
  and (campaign is null or length(campaign) <= 120)
  and (campaign_slug is null or length(campaign_slug) <= 120)
  and (lead_reference is null or length(lead_reference) <= 40)
  and pg_column_size(coalesce(payload, '{}'::jsonb)) <= 4000
);

drop policy if exists "reco public insert" on public.capture_recommendations;