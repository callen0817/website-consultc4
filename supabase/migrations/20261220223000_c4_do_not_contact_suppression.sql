
create table public.c4_do_not_contact (
 scope text not null check(scope in ('EMAIL','DOMAIN','COMPANY_ID')),
 identity text not null check(identity=lower(btrim(identity)) and length(identity) between 1 and 320),
 recorded_at timestamptz not null default now(),
 primary key(scope,identity)
);
alter table public.c4_do_not_contact enable row level security;
revoke all on public.c4_do_not_contact from public, anon, authenticated;
grant select,insert on public.c4_do_not_contact to service_role;
create function public.c4_outreach_suppressed(_email text,_company_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.c4_do_not_contact d where
 (d.scope='EMAIL' and d.identity=lower(btrim(_email))) or
 (d.scope='DOMAIN' and d.identity=split_part(lower(btrim(_email)),'@',2)) or
 (d.scope='COMPANY_ID' and d.identity=_company_id::text))
or exists(select 1 from public.outreach_opt_outs x where x.recipient=lower(btrim(_email)))
$$;
revoke execute on function public.c4_outreach_suppressed(text,uuid) from public,anon,authenticated;
grant execute on function public.c4_outreach_suppressed(text,uuid) to service_role;

create or replace function public.outreach_address_allowed(_recipient text)
returns boolean language sql stable security definer set search_path='' as $$
 select public.opportunity_has_email(_recipient)
 and not public.c4_outreach_suppressed(_recipient,null)
 and not exists(select 1 from public.outreach_threads where recipient=lower(btrim(_recipient)))
 and not exists(select 1 from public.opportunities o join public.c4_do_not_contact d
 on d.scope='COMPANY_ID' and d.identity=o.company_id::text
 where lower(btrim(o.email))=lower(btrim(_recipient)) and not coalesce(o.is_demo,false))
$$;
create function public.c4_apply_suppression() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(new.is_demo,false) and new.kind='PROJECT'
 and coalesce(new.funnel_stage,'') not in ('WON','CLOSED_WON') 
 and public.c4_outreach_suppressed(new.email,new.company_id) then
  new.pre_archive_status := coalesce(new.pre_archive_status,new.outreach_status);
  new.archived_at := coalesce(new.archived_at,now());
  new.funnel_stage := 'LOST';
  new.lost_reason := 'Outreach opt-out';
  new.status_change_reason := 'Outreach opt-out';
  if new.outreach_sent_at is null and new.outreach_status not in ('SENT','REPLIED','INTERESTED') then
   new.outreach_status := 'NOT_INTERESTED';
  end if;
 end if;
 return new;
end
$$;
revoke execute on function public.c4_apply_suppression() from public,anon,authenticated;
create trigger czy_c4_enforce_suppression before insert or update on public.opportunities
for each row execute function public.c4_apply_suppression();

create function public.c4_record_do_not_contact(_scope text,_identity text)
returns integer language plpgsql set search_path='' as $$
declare s text:=upper(btrim(_scope)); v text:=lower(btrim(_identity)); affected int;
begin
 if s is null or v is null or not (
  (s='EMAIL' and v ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') or
  (s='DOMAIN' and v ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' and v not in
     ('gmail.com','outlook.com','yahoo.com','hotmail.com','icloud.com','aol.com','proton.me','googlemail.com','live.com','msn.com','me.com','comcast.net','protonmail.com')) or
  (s='COMPANY_ID' and v ~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')
 ) then raise exception 'Invalid suppression scope or identity'; end if;
 insert into public.c4_do_not_contact(scope,identity) values(s,v) on conflict do nothing;
 update public.opportunities o set updated_at=now() where o.kind='PROJECT' and not coalesce(o.is_demo,false)
  and coalesce(o.funnel_stage,'') not in ('WON','CLOSED_WON')
  and (o.archived_at is null or coalesce(o.funnel_stage,'') <> 'LOST')
  and ((s='EMAIL' and lower(btrim(o.email))=v) or (s='DOMAIN' and split_part(lower(btrim(o.email)),'@',2)=v) or (s='COMPANY_ID' and o.company_id::text=v));
 get diagnostics affected = row_count;
 return affected;
end
$$;
revoke execute on function public.c4_record_do_not_contact(text,text) from public,anon,authenticated;
grant execute on function public.c4_record_do_not_contact(text,text) to service_role;

create function public.c4_archive_existing_email_optout() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform public.c4_record_do_not_contact('EMAIL',new.recipient);
 return new;
end
$$;
revoke execute on function public.c4_archive_existing_email_optout() from public,anon,authenticated;
create trigger c4_archive_existing_email_optout after insert on public.outreach_opt_outs
for each row execute function public.c4_archive_existing_email_optout();
