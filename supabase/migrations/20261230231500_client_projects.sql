-- Access to a specific project does not grant any internal role or lead access.
begin;
create table public.client_project_access (
  lead_id uuid not null references public.leads(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  granted_email text not null,
  viewer text check (viewer is null or (length(viewer)<=1600 and viewer ~ '^https://[^[:space:]]+$')),
  granted_by uuid default auth.uid(),
  granted_at timestamptz default now(),
  primary key (lead_id,member_id)
);
alter table public.client_project_access enable row level security;
revoke all on public.client_project_access from public, anon, authenticated;
grant insert on public.client_project_access to service_role;
-- Remove the grant permanently if the verified identity changes.
create function public.c4_clear_client_grants() returns trigger language plpgsql security definer set search_path=pg_catalog as $client$
begin
  delete from public.client_project_access where member_id=new.id;
  return new;
end; $client$;
revoke all on function public.c4_clear_client_grants() from public,anon,authenticated;
create trigger c4_clear_client_identity after update of email on auth.users
  for each row when (lower(old.email) is distinct from lower(new.email)) execute function public.c4_clear_client_grants();
create index client_project_member on public.client_project_access(member_id);
create function public.c4_client_access(_lead uuid, _action text default 'list', _email text default null, _viewer text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare u uuid;
begin
  if not coalesce(public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'staff'),false)
      or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
    raise exception 'Staff access required';
  end if;
  if _action='grant' then
    select id into strict u from auth.users where lower(email)=lower(trim(_email)) and email_confirmed_at is not null;
    insert into public.client_project_access(lead_id,member_id,granted_email,viewer)
    values(_lead,u,lower(trim(_email)),nullif(trim(_viewer),''))
    on conflict(lead_id,member_id) do update set viewer=excluded.viewer,granted_email=excluded.granted_email,
      granted_at=now(),granted_by=auth.uid();
  elsif _action='revoke' then
    delete from public.client_project_access where lead_id=_lead and granted_email=lower(trim(_email));
  elsif _action is distinct from 'list' then raise exception 'Invalid operation';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email',a.granted_email,'viewer',a.viewer))
    from public.client_project_access a where a.lead_id=_lead),'[]'::jsonb);
exception when no_data_found then raise exception 'Client must first confirm their account email.';
end; $$;

-- No IDs supplied by the browser. An email change invalidates previous grants.
create function public.c4_my_projects() returns jsonb language sql stable security definer
set search_path=pg_catalog as $$
select coalesce(jsonb_agg(jsonb_build_object(
  'reference',l.reference,'address',l.address,'xy',l.answers#>'{site,xy}',
  'status',case when l.status in ('WON','ACTIVE') then 'won'
     when l.status='LOST' then 'lost'
     when l.status in ('COMPLETE','ARCHIVED','HISTORICAL') then 'archived' else 'pending' end,
  'expires',case when l.status='LOST' then l.status_changed_at+interval '24 hours' end,
  'viewer',case when l.status<>'LOST' then a.viewer end
) order by l.created_at desc),'[]'::jsonb)
from public.client_project_access a
join auth.users u on u.id=a.member_id and u.email_confirmed_at is not null and lower(u.email)=a.granted_email
join public.leads l on l.id=a.lead_id
where a.member_id=auth.uid() and (l.status<>'LOST' or l.status_changed_at>now()-interval '24 hours');
$$;
revoke all on function public.c4_client_access(uuid,text,text,text), public.c4_my_projects() from public,anon;
grant execute on function public.c4_client_access(uuid,text,text,text), public.c4_my_projects() to authenticated;
commit;
