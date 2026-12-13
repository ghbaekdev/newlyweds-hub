-- Apply before deploying the code that stops reading the per-person columns.
-- Copies per-person answers into the household answers the deployed code already reads.
begin;

-- The write guard rejects accounts waiting for withdrawal and would abort the backfill.
alter table public.household_profiles disable trigger household_profiles_require_active_owner;

with answers as (
  select
    user_id,
    coalesce(housing_conditions, '{}') as conditions,
    -- One income alone stays empty: filling it could newly reject a household.
    -- A larger sum would not survive as a JSON number in the app.
    case
      when applicant_monthly_income_krw + partner_monthly_income_krw <= 9007199254740991
        then applicant_monthly_income_krw + partner_monthly_income_krw
    end as income,
    case
      when applicant_home_ownership = 'owned'
        or (marriage_status = 'married' and partner_home_ownership = 'owned') then 'owned'
      when applicant_home_ownership = 'not_owned'
        and (marriage_status = 'other' or partner_home_ownership = 'not_owned') then 'not_owned'
    end as ownership
  from public.household_profiles
), filled as (
  select user_id, conditions || jsonb_strip_nulls(jsonb_build_object(
    'assessedHouseholdIncomeKrw',
      case when conditions->>'assessedHouseholdIncomeKrw' is null then income end,
    'householdHomeOwnership',
      case when conditions->>'householdHomeOwnership' is null then ownership end
  )) as conditions
  from answers
)
update public.household_profiles as profile
set housing_conditions = filled.conditions
from filled
where profile.user_id = filled.user_id
  and filled.conditions <> coalesce(profile.housing_conditions, '{}');

alter table public.household_profiles enable trigger household_profiles_require_active_owner;

commit;
