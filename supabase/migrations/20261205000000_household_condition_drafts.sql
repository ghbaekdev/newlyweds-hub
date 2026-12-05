-- A cleared row retains its version as a receipt and prevents stale tabs from
-- recreating an earlier draft. Deleting the account removes the row.
create table public.household_condition_drafts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  version uuid not null,
  draft jsonb check (
    draft is null or (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 16384)
  )
);

alter table public.household_condition_drafts enable row level security;
revoke all on public.household_condition_drafts from public, anon, authenticated;
grant select on public.household_condition_drafts to authenticated;
create policy "condition drafts are readable by their active owner"
  on public.household_condition_drafts for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_service_account()));

create trigger household_condition_drafts_require_active_owner
  before insert or update on public.household_condition_drafts
  for each row execute function account_private.require_active_profile_write();

create function public.write_household_condition_draft(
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
      applicant_monthly_income_krw = excluded.applicant_monthly_income_krw,
      partner_monthly_income_krw = excluded.partner_monthly_income_krw,
      applicant_home_ownership = excluded.applicant_home_ownership,
      partner_home_ownership = excluded.partner_home_ownership,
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

-- Route profile mutations through the same version check as draft mutations.
revoke insert, update on public.household_profiles from authenticated;
