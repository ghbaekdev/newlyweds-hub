create table public.saved_housing_notices (
  user_id uuid not null references auth.users (id) on delete cascade,
  notice_slug text not null check (notice_slug ~ '^(rent|sale)-[0-9]+$'),
  title text not null,
  kind text not null check (kind in ('임대', '분양')),
  location text not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, notice_slug)
);
alter table public.saved_housing_notices enable row level security;
revoke all on public.saved_housing_notices from public, anon, authenticated;
grant select, insert, delete on public.saved_housing_notices to authenticated;
create policy "active owners manage saved notices"
  on public.saved_housing_notices for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_service_account()))
  with check (user_id = (select auth.uid()) and (select public.is_active_service_account()));
create trigger saved_housing_notices_require_active_owner
  before insert on public.saved_housing_notices
  for each row execute function account_private.require_active_profile_write();
