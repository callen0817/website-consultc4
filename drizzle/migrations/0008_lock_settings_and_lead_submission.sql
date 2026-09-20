-- 1. Public configuration is separated from internal settings.
create table if not exists public.public_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  description text,
  updated_at timestamptz not null default now()
);

grant select on public.public_settings to anon;
grant select on public.public_settings to authenticated;
grant all on public.public_settings to service_role;

alter table public.public_settings enable row level security;

drop policy if exists "public settings read" on public.public_settings;
create policy "public settings read" on public.public_settings
  for select to anon, authenticated using (true);

drop policy if exists "public settings admin write" on public.public_settings;
create policy "public settings admin write" on public.public_settings
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

insert into public.public_settings (key, value, description)
select key, value, description from public.settings
where key in ('scheduling_provider', 'scheduling_url', 'scheduling_fallback_email')
on conflict (key) do nothing;

insert into public.public_settings (key, value, description) values
  ('scheduling_provider', '""'::jsonb, 'Connected booking provider name — blank until one is connected'),
  ('scheduling_url', '""'::jsonb, 'Booking URL — blank means the email fallback is used'),
  ('scheduling_fallback_email', '"chris@consultc4.com"'::jsonb, 'Fallback email for project review requests')
on conflict (key) do nothing;

-- 2. Internal settings are no longer publicly readable.
drop policy if exists "settings public read" on public.settings;
revoke select on public.settings from anon;

drop policy if exists "settings staff read" on public.settings;
create policy "settings staff read" on public.settings
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

-- 3. The public site no longer writes leads directly; the submit-lead function
--    (service role) validates, throttles and derives internal economics.
drop policy if exists "leads public insert" on public.leads;
revoke insert on public.leads from anon;

-- 4. Lightweight server-side size limits on public funnel event writes.
alter table public.funnel_events drop constraint if exists funnel_events_field_limits;
alter table public.funnel_events add constraint funnel_events_field_limits check (
  char_length(coalesce(event, '')) <= 80
  and char_length(coalesce(step, '')) <= 80
  and char_length(coalesce(session_id, '')) <= 80
  and char_length(coalesce(lead_reference, '')) <= 40
  and char_length(coalesce(campaign, '')) <= 200
  and char_length(coalesce(campaign_slug, '')) <= 120
  and char_length(coalesce(landing_page, '')) <= 300
  and char_length(coalesce(landing_variant, '')) <= 120
  and pg_column_size(payload) <= 8000
) not valid;