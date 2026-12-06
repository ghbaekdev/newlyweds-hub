alter table public.saved_housing_notices
  add column official_url text,
  add column official_snapshot jsonb,
  add constraint saved_housing_snapshot_object
    check (official_snapshot is null or jsonb_typeof(official_snapshot) = 'object');
