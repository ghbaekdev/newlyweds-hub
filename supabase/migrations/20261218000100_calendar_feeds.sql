-- Calendar subscription: one private feed address per account. The address holds a
-- random token only, so no name, email or account id appears in it.
create table public.calendar_feeds (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Keep in step with feedToken.ts.
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{32}$'),
  created_at timestamptz not null default now()
);

alter table public.calendar_feeds enable row level security;
revoke all on public.calendar_feeds from public, anon, authenticated, service_role;

-- user_id is listed because PostgREST's merge upsert sets every payload column, and Postgres
-- needs update privilege on each of them. The with-check below still pins user_id to the caller.
grant select, insert, update (user_id, token, created_at), delete
  on public.calendar_feeds to authenticated;
create policy "active owners manage calendar feed"
  on public.calendar_feeds for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_service_account()))
  with check (user_id = (select auth.uid()) and (select public.is_active_service_account()));

-- The feed route finds the account by token with the secret key.
-- It reads saved_housing_notices, which service_role can already select.
grant select on public.calendar_feeds to service_role;

create trigger calendar_feeds_require_active_owner
  before insert on public.calendar_feeds
  for each row execute function account_private.require_active_profile_write();

-- The address stops working as soon as withdrawal is requested, before the account is deleted.
create function account_private.remove_withdrawing_calendar_feed()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.calendar_feeds where user_id = new.user_id;
  return new;
end;
$$;
revoke all on function account_private.remove_withdrawing_calendar_feed()
  from public, anon, authenticated, service_role;
create trigger withdrawals_remove_calendar_feed
  after insert on account_private.withdrawals
  for each row execute function account_private.remove_withdrawing_calendar_feed();
