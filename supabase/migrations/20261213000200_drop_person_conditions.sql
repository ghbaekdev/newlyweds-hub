-- Apply only after the code that stops reading the per-person columns is deployed.
-- Mirrors upgradeHousingConditions, then drops what it replaced.
begin;

alter table public.household_profiles disable trigger household_profiles_require_active_owner;
alter table public.household_condition_drafts
  disable trigger household_condition_drafts_require_active_owner;

with upgraded as (
  select
    user_id,
    housing_conditions
      - array['singleParent', 'supportedSingleParent', 'accessibleHousingEligible',
        'benefitRecipient', 'nearPovertyEligible']
      || case
        when housing_conditions ? 'lowIncomeEligible' then '{}'::jsonb
        when 'true' in (
          coalesce(housing_conditions->>'benefitRecipient', ''),
          coalesce(housing_conditions->>'nearPovertyEligible', ''),
          coalesce(housing_conditions->>'supportedSingleParent', '')
        ) then '{"lowIncomeEligible": true}'
        when housing_conditions->>'benefitRecipient' = 'false'
          and housing_conditions->>'nearPovertyEligible' = 'false'
          then '{"lowIncomeEligible": false}'
        when housing_conditions ?| array['benefitRecipient', 'nearPovertyEligible']
          then '{"lowIncomeEligible": null}'
        else '{}'
      end
      || case
        when jsonb_typeof(housing_conditions->'children') = 'array' then jsonb_build_object(
          'children', (
            -- An adoption could qualify as a newborn household, so keep that child undecided.
            select coalesce(jsonb_agg(
              child - 'adoptedOn' || case
                when child->>'adoptedOn' is not null then '{"bornOn": null}'::jsonb
                else '{}'
              end
              order by position
            ), '[]')
            from jsonb_array_elements(housing_conditions->'children')
              with ordinality as listed (child, position)
          )
        )
        else '{}'
      end as conditions
  from public.household_profiles
  where housing_conditions is not null
)
update public.household_profiles as profile
set housing_conditions = nullif(upgraded.conditions, '{}')
from upgraded
where profile.user_id = upgraded.user_id
  and nullif(upgraded.conditions, '{}') is distinct from profile.housing_conditions;

-- Question numbers changed. A new version makes tabs holding an old draft conflict.
update public.household_condition_drafts
set draft = null, version = gen_random_uuid()
where draft is not null;

alter table public.household_profiles enable trigger household_profiles_require_active_owner;
alter table public.household_condition_drafts
  enable trigger household_condition_drafts_require_active_owner;

alter table public.household_profiles
  drop column applicant_monthly_income_krw,
  drop column partner_monthly_income_krw,
  drop column applicant_home_ownership,
  drop column partner_home_ownership;

create or replace function public.write_household_condition_draft(
  expected_version uuid, request_version uuid, next_draft jsonb, applied_profile jsonb
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  current_version uuid;
  profile public.household_profiles;
begin
  if owner_id is null or not public.is_active_service_account() then
    return 'unauthorized';
  end if;
  if request_version is null or request_version is not distinct from expected_version then
    return 'conflict';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 20261205));
  select version into current_version from public.household_condition_drafts where user_id = owner_id;
  if current_version = request_version then
    return 'saved';
  end if;
  if current_version is distinct from expected_version then
    return 'conflict';
  end if;

  insert into public.household_condition_drafts (user_id, version, draft)
    values (owner_id, request_version, next_draft)
    on conflict (user_id) do update set version = excluded.version, draft = excluded.draft;

  if applied_profile is not null then
    profile := pg_catalog.jsonb_populate_record(null::public.household_profiles, applied_profile);
    profile.user_id := owner_id;
    insert into public.household_profiles select (profile).*
    on conflict (user_id) do update set
      desired_regions = excluded.desired_regions,
      applicant_residence_province = excluded.applicant_residence_province,
      applicant_residence_district = excluded.applicant_residence_district,
      applicant_residence_since = excluded.applicant_residence_since,
      partner_residence_province = excluded.partner_residence_province,
      partner_residence_district = excluded.partner_residence_district,
      partner_residence_since = excluded.partner_residence_since,
      marriage_status = excluded.marriage_status,
      marriage_registered_on = excluded.marriage_registered_on,
      household_size = excluded.household_size,
      housing_conditions = excluded.housing_conditions;
  end if;
  return 'saved';
end;
$$;

revoke all on function public.write_household_condition_draft(uuid, uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.write_household_condition_draft(uuid, uuid, jsonb, jsonb)
  to authenticated;

commit;
