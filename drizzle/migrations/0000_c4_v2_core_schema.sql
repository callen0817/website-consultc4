-- ============ roles ============
create type public.app_role as enum ('admin','staff');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "own roles readable" on public.user_roles for select to authenticated
using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- first ever user becomes admin (bootstrap)
create or replace function public.bootstrap_first_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end; $$;
create trigger on_auth_user_bootstrap after insert on auth.users
for each row execute function public.bootstrap_first_admin();

-- ============ shared updated_at ============
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

-- ============ configuration ============
create table public.settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.settings to authenticated;
grant all on public.settings to service_role;
grant select on public.settings to anon;
alter table public.settings enable row level security;
create policy "settings public read" on public.settings for select to anon, authenticated using (true);
create policy "settings admin write" on public.settings for all to authenticated
using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  label text not null,
  amount numeric not null,
  unit text not null,
  internal_only boolean not null default false,
  active boolean not null default true,
  notes text,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.pricing_rules to authenticated;
grant all on public.pricing_rules to service_role;
grant select on public.pricing_rules to anon;
alter table public.pricing_rules enable row level security;
create policy "pricing public read non-internal" on public.pricing_rules for select to anon using (internal_only = false and active = true);
create policy "pricing auth read" on public.pricing_rules for select to authenticated using (true);
create policy "pricing admin write" on public.pricing_rules for all to authenticated
using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger t_pricing_rules_touch before update on public.pricing_rules for each row execute function public.touch_updated_at();

create table public.service_types (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category text,
  sort_order int not null default 0,
  active boolean not null default true
);
create table public.equipment_types (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  manufacturer text,
  method text not null,
  notes text,
  active boolean not null default true
);
create table public.lead_sources (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  active boolean not null default true
);
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  channel text,
  landing_variant text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.service_types, public.equipment_types, public.lead_sources, public.campaigns to anon, authenticated;
grant insert, update, delete on public.service_types, public.equipment_types, public.lead_sources, public.campaigns to authenticated;
grant all on public.service_types, public.equipment_types, public.lead_sources, public.campaigns to service_role;
alter table public.service_types enable row level security;
alter table public.equipment_types enable row level security;
alter table public.lead_sources enable row level security;
alter table public.campaigns enable row level security;
create policy "svc read" on public.service_types for select to anon, authenticated using (true);
create policy "svc admin" on public.service_types for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "eq read" on public.equipment_types for select to anon, authenticated using (true);
create policy "eq admin" on public.equipment_types for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "ls read" on public.lead_sources for select to anon, authenticated using (true);
create policy "ls admin" on public.lead_sources for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "camp read" on public.campaigns for select to anon, authenticated using (true);
create policy "camp admin" on public.campaigns for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- ============ CRM core ============
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null default 'C4-' || to_char(now(),'YYMM') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,5)),
  status text not null default 'NEW',
  -- contact
  client_name text,
  company_name text,
  email text,
  phone text,
  -- project
  project_type text,
  deliverables text[] not null default '{}',
  size_value numeric,
  size_unit text,
  size_unknown boolean not null default false,
  address text,
  city text,
  state text,
  country text,
  timeline text,
  target_date date,
  has_existing_data text,
  existing_formats text[] not null default '{}',
  notes text,
  answers jsonb not null default '{}'::jsonb,
  -- recommendation
  recommended_method text,
  recommended_equipment text,
  recommendation_reasons text[] not null default '{}',
  recommended_deliverables text[] not null default '{}',
  -- customer facing estimate
  estimate_low numeric,
  estimate_high numeric,
  estimate_breakdown jsonb not null default '[]'::jsonb,
  location_review_required boolean not null default false,
  -- internal
  internal_travel_cost numeric default 0,
  internal_bim_cost numeric default 0,
  internal_processing_hours numeric default 0,
  internal_gross_margin numeric,
  -- attribution
  lead_source text default 'website',
  campaign text,
  landing_variant text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  referrer text,
  call_status text default 'NOT_SCHEDULED',
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_status_idx on public.leads(status);
create index leads_created_idx on public.leads(created_at desc);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  project_number text unique,
  name text not null,
  status text not null default 'ACTIVE',
  contract_value numeric,
  percent_complete numeric default 0,
  drive_folder_url text,
  drive_folder_created boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.project_requirements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  discipline text,
  lod text default 'LOD 300',
  inclusions text[] not null default '{}',
  exclusions text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now()
);
create table public.capture_recommendations (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete cascade,
  method text not null,
  equipment text,
  rationale text[] not null default '{}',
  accuracy_note text,
  created_at timestamptz not null default now()
);
create table public.estimates (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete cascade,
  low_total numeric,
  high_total numeric,
  internal_cost_total numeric,
  margin_estimate numeric,
  version int not null default 1,
  created_at timestamptz not null default now()
);
create table public.estimate_line_items (
  id uuid primary key default gen_random_uuid(),
  estimate_id uuid references public.estimates(id) on delete cascade,
  label text not null,
  basis text,
  quantity numeric,
  rate numeric,
  low_amount numeric,
  high_amount numeric,
  internal_only boolean not null default false,
  sort_order int not null default 0
);
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete cascade,
  status text not null default 'QUOTE_PREPARATION',
  total numeric,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.legal_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  version text not null,
  body text not null,
  is_active boolean not null default false,
  locked boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  name text not null,
  blocks jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.proposal_records (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  proposal_number text,
  proposal_date date default current_date,
  prepared_for text,
  reference text,
  scope_blocks jsonb not null default '[]'::jsonb,
  assumptions jsonb not null default '[]'::jsonb,
  exclusions jsonb not null default '[]'::jsonb,
  pricing_lines jsonb not null default '[]'::jsonb,
  notes jsonb not null default '[]'::jsonb,
  subtotal numeric,
  tax numeric default 0,
  total numeric,
  legal_template_id uuid references public.legal_templates(id),
  status text not null default 'DRAFT',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.invoice_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete set null,
  invoice_number text,
  invoice_date date default current_date,
  client_name text,
  company_name text,
  address text,
  email text,
  phone text,
  line_items jsonb not null default '[]'::jsonb,
  subtotal numeric,
  tax numeric default 0,
  total numeric,
  status text not null default 'DRAFT',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.contractors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  market text,
  email text,
  phone text,
  day_rate numeric,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.contractor_capabilities (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid references public.contractors(id) on delete cascade,
  equipment_slug text not null,
  notes text
);
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null,
  detail text,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now()
);
create table public.issues (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  title text not null,
  severity text not null default 'MEDIUM',
  status text not null default 'OPEN',
  detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  title text not null,
  estimated_value numeric,
  stage text not null default 'IDENTIFIED',
  detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.funnel_events (
  id uuid primary key default gen_random_uuid(),
  session_id text,
  lead_id uuid references public.leads(id) on delete set null,
  event text not null,
  step text,
  landing_variant text,
  campaign text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- grants: admin-only tables
grant select, insert, update, delete on
  public.companies, public.clients, public.leads, public.projects, public.project_requirements,
  public.capture_recommendations, public.estimates, public.estimate_line_items, public.quotes,
  public.legal_templates, public.document_templates, public.proposal_records, public.invoice_records,
  public.contractors, public.contractor_capabilities, public.activities, public.issues,
  public.opportunities, public.funnel_events
to authenticated;
grant all on
  public.companies, public.clients, public.leads, public.projects, public.project_requirements,
  public.capture_recommendations, public.estimates, public.estimate_line_items, public.quotes,
  public.legal_templates, public.document_templates, public.proposal_records, public.invoice_records,
  public.contractors, public.contractor_capabilities, public.activities, public.issues,
  public.opportunities, public.funnel_events
to service_role;
-- public funnel needs to write leads + events only
grant insert on public.leads to anon;
grant insert on public.funnel_events to anon;
grant insert on public.capture_recommendations to anon;

alter table public.companies enable row level security;
alter table public.clients enable row level security;
alter table public.leads enable row level security;
alter table public.projects enable row level security;
alter table public.project_requirements enable row level security;
alter table public.capture_recommendations enable row level security;
alter table public.estimates enable row level security;
alter table public.estimate_line_items enable row level security;
alter table public.quotes enable row level security;
alter table public.legal_templates enable row level security;
alter table public.document_templates enable row level security;
alter table public.proposal_records enable row level security;
alter table public.invoice_records enable row level security;
alter table public.contractors enable row level security;
alter table public.contractor_capabilities enable row level security;
alter table public.activities enable row level security;
alter table public.issues enable row level security;
alter table public.opportunities enable row level security;
alter table public.funnel_events enable row level security;

do $$
declare t text;
begin
  foreach t in array array['companies','clients','projects','project_requirements','capture_recommendations',
    'estimates','estimate_line_items','quotes','legal_templates','document_templates','proposal_records',
    'invoice_records','contractors','contractor_capabilities','activities','issues','opportunities','funnel_events']
  loop
    execute format('create policy "staff all" on public.%I for all to authenticated using (public.has_role(auth.uid(),''admin'') or public.has_role(auth.uid(),''staff'')) with check (public.has_role(auth.uid(),''admin'') or public.has_role(auth.uid(),''staff''))', t);
  end loop;
end $$;

create policy "leads staff all" on public.leads for all to authenticated
using (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'staff'))
with check (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'staff'));
create policy "leads public insert" on public.leads for insert to anon with check (true);
create policy "events public insert" on public.funnel_events for insert to anon with check (true);
create policy "reco public insert" on public.capture_recommendations for insert to anon with check (true);

create trigger t_leads_touch before update on public.leads for each row execute function public.touch_updated_at();
create trigger t_projects_touch before update on public.projects for each row execute function public.touch_updated_at();
create trigger t_proposals_touch before update on public.proposal_records for each row execute function public.touch_updated_at();
create trigger t_invoices_touch before update on public.invoice_records for each row execute function public.touch_updated_at();

-- ============ seed configuration ============
insert into public.settings (key, value, description) values
  ('legal_company_name', '"C4 Consulting"'::jsonb, 'Authoritative legal entity name — REQUIRES C4 CONFIRMATION'),
  ('retainer_percent', '15'::jsonb, 'Standard retainer percentage'),
  ('credit_card_fee_percent', '4.5'::jsonb, 'Credit card processing fee'),
  ('bim_default_lod', '"LOD 300+"'::jsonb, 'Standard BIM target'),
  ('proposal_number_prefix', '""'::jsonb, 'Proposal numbering convention — not assumed'),
  ('drive_root_folder', '"C4 PROJECTS"'::jsonb, 'Google Drive root folder');

insert into public.pricing_rules (key, label, amount, unit, internal_only, notes) values
  ('min_invoice','Minimum project invoice',750,'flat',false,null),
  ('lidar_base','LiDAR base project fee',500,'flat',false,null),
  ('lidar_per_sf','LiDAR capture',0.25,'per_sf',false,null),
  ('matterport_base','Matterport base project fee',500,'flat',false,null),
  ('matterport_per_sf','Matterport capture',0.25,'per_sf',false,null),
  ('scan_plus_bim_per_sf','Scan + BIM',1.25,'per_sf',false,null),
  ('bim_from_scan_per_sf','BIM from existing scan data',1.00,'per_sf',false,null),
  ('nonstandard_bim_hourly','Nonstandard BIM / additional modeling',50,'per_hour',false,null),
  ('capture_hourly','General hourly capture rate',206.25,'per_hour',false,null),
  ('drone_base','Drone base fee',2000,'flat',false,'Does not include every possible deliverable'),
  ('mobile_day_rate','Landscape / walked mobile capture day rate',1650,'per_day',false,'~25 acres per capture day'),
  ('outsourced_bim_hourly','Outsourced BIM production cost',20,'per_hour',true,'INTERNAL ONLY'),
  ('travel_established_market','Travel / contractor cost, established market',1000,'flat',true,'INTERNAL ONLY'),
  ('processing_hours_per_10k_sf','LiDAR processing assumption',4,'per_hour',true,'INTERNAL metric'),
  ('mobile_processing_allowance','Processing allowance on day-rate work',0.3333,'ratio',true,'One third of capture day-rate amount');

insert into public.equipment_types (slug,name,manufacturer,method,notes) values
  ('rtc360','Leica RTC360','Leica','terrestrial_lidar','Static terrestrial LiDAR'),
  ('navvis_vlx','NavVis VLX','NavVis','mobile_lidar','Mobile mapping for large interiors'),
  ('matterport_pro3','Matterport Pro3','Matterport','matterport','Virtual tours and record documentation'),
  ('hovermap','Hovermap','Emesent','mobile_mapping','Difficult-access and specialized site work'),
  ('drone','Drone / Photogrammetry',null,'aerial','Aerial mapping and roofs');

insert into public.lead_sources (slug,name) values
  ('website','Website'),('meta_ads','Instagram / Meta Ads'),('google_ads','Google Ads'),
  ('linkedin','LinkedIn'),('cold_email','Cold Email'),('phone_sms','Phone / SMS'),
  ('permit_intel','Permit intelligence'),('property_intel','Property transaction intelligence'),
  ('referral','Referral'),('existing_client','Existing Client'),('organic','Organic Search'),('other','Other');

insert into public.service_types (slug,name,category,sort_order) values
  ('lidar-scanning','LiDAR Scanning','capture',1),('matterport','Matterport','capture',2),
  ('drone-capture','Drone Capture','capture',3),('photogrammetry','Photogrammetry','capture',4),
  ('scan-to-bim','Scan-to-BIM','modeling',5),('scan-to-cad','Scan-to-CAD','modeling',6),
  ('bim','BIM','modeling',7),('cad','CAD','modeling',8),('floor-plans','Floor Plans','modeling',9),
  ('virtual-tours','Virtual Tours','documentation',10),
  ('point-cloud-registration','Point Cloud Registration','processing',11),
  ('point-cloud-cleanup','Point Cloud Cleanup','processing',12),
  ('pointcloud-to-bim','Existing Point Cloud to BIM','modeling',13),
  ('pointcloud-to-cad','Existing Point Cloud to CAD','modeling',14),
  ('existing-conditions','Existing Conditions Documentation','documentation',15),
  ('progress-documentation','Progress Documentation','documentation',16),
  ('insurance-record','Insurance / Record Documentation','documentation',17),
  ('custom','Custom / Other','other',18);

insert into public.contractors (name, market, day_rate, notes) values
  ('C4 in-house (Miami)','Miami',null,'No external contractor cost within ~100 miles'),
  ('Coverage partner — New York City','New York City',null,'Established market'),
  ('Coverage partner — Atlanta','Atlanta',null,'Established market'),
  ('Coverage partner — Houston','Houston',null,'Established market'),
  ('Coverage partner — Los Angeles','Los Angeles',null,'Established market');

insert into public.legal_templates (name, version, body, is_active, locked) values
  ('General Terms and Conditions for Services','PENDING-C4-UPLOAD',
   'PLACEHOLDER — the authoritative C4 General Terms and Conditions have not been loaded yet. Do not issue a proposal using this record. An authorized administrator must paste the approved final text here verbatim.',
   true, true);