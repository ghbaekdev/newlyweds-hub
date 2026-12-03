alter table public.household_profiles
  add column housing_conditions jsonb,
  add constraint household_profiles_housing_conditions_shape check (
    housing_conditions is null or (
      jsonb_typeof(housing_conditions) = 'object'
      and octet_length(housing_conditions::text) <= 8192
    )
  );
