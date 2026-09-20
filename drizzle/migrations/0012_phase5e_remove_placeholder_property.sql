-- Phase 5E cleanup: remove the single placeholder Fairfax property created from an
-- ADDRESS_1 value of "0" (not a real street address). The adapter now rejects
-- address values containing no letters. Source permit signals are untouched.
do $$
declare bad_property uuid;
begin
  select id into bad_property from public.intel_properties
  where normalized_address = '0-fairfax-county-va-va';
  if bad_property is null then return; end if;

  update public.opportunities set intel_property_id = null where intel_property_id = bad_property;
  delete from public.intel_signal_links
  where entity_type = 'PROPERTY' and entity_id = bad_property;
  delete from public.intel_event_properties where property_id = bad_property;
  update public.intel_projects set property_id = null where property_id = bad_property;
  delete from public.intel_properties where id = bad_property;
end $$;