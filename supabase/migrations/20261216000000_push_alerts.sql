-- Web push alerts: one row per browser, one settings row per account, and a log
-- that keeps the same alert from being sent twice.
create table public.push_subscriptions (
  -- The sender requests this address, and the RPC below can be called directly, so only
  -- browser push services are accepted. Keep in step with parsePushSubscription.ts.
  endpoint text primary key check (
    char_length(endpoint) <= 2048
    and endpoint ~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))/'
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 202),
  auth text not null check (char_length(auth) <= 202),
  created_at timestamptz not null default now(),
  last_success_at timestamptz
);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

create table public.alert_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  opens boolean not null default true,
  closes boolean not null default true,
  winners boolean not null default true,
  matches boolean not null default true,
  consented_at timestamptz not null,
  matches_enabled_on date not null
);

create table public.alert_deliveries (
  user_id uuid not null references auth.users (id) on delete cascade,
  notice_slug text not null,
  kind text not null check (kind in ('opens', 'closes', 'winners', 'matches')),
  -- The day the alert points at; a corrected date alerts again.
  target_on date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, notice_slug, kind, target_on)
);

alter table public.push_subscriptions enable row level security;
alter table public.alert_settings enable row level security;
alter table public.alert_deliveries enable row level security;
revoke all on public.push_subscriptions, public.alert_settings, public.alert_deliveries
  from public, anon, authenticated, service_role;

grant select, update (opens, closes, winners, matches, matches_enabled_on)
  on public.alert_settings to authenticated;
create policy "active owners manage alert settings"
  on public.alert_settings for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_service_account()))
  with check (user_id = (select auth.uid()) and (select public.is_active_service_account()));

-- The daily sender reads every account with the secret key.
grant select, insert, update, delete
  on public.push_subscriptions, public.alert_settings, public.alert_deliveries to service_role;
grant select on public.saved_housing_notices, public.household_profiles to service_role;

create trigger push_subscriptions_require_active_owner
  before insert on public.push_subscriptions
  for each row execute function account_private.require_active_profile_write();

-- Turns alerts on for this browser. A browser belongs to one account at a time,
-- so a row left by another account is replaced.
create function public.register_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  had_device boolean;
  today date := (pg_catalog.now() at time zone 'Asia/Seoul')::date;
begin
  if owner_id is null or not public.is_active_service_account() then
    raise insufficient_privilege using message = 'An active account is required';
  end if;

  select exists (select 1 from public.push_subscriptions where user_id = owner_id)
    into had_device;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
    values (p_endpoint, owner_id, p_p256dh, p_auth);
  -- Keep the ten newest browsers, so one account cannot hold up everyone's alerts.
  delete from public.push_subscriptions
    where user_id = owner_id and endpoint not in (
      select endpoint from public.push_subscriptions
        where user_id = owner_id order by created_at desc limit 10
    );

  insert into public.alert_settings (user_id, consented_at, matches_enabled_on)
    values (owner_id, pg_catalog.now(), today)
  on conflict (user_id) do nothing;
  -- Coming back after every browser was off: skip what was posted meanwhile.
  if not had_device then
    update public.alert_settings
      set consented_at = pg_catalog.now(), matches_enabled_on = today
      where user_id = owner_id;
  end if;
end;
$$;
revoke all on function public.register_push_subscription(text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.register_push_subscription(text, text, text) to authenticated;

-- Stop alerts as soon as withdrawal is requested, before the account is deleted.
create function account_private.remove_withdrawing_push_subscriptions()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.push_subscriptions where user_id = new.user_id;
  return new;
end;
$$;
revoke all on function account_private.remove_withdrawing_push_subscriptions()
  from public, anon, authenticated, service_role;
create trigger withdrawals_remove_push_subscriptions
  after insert on account_private.withdrawals
  for each row execute function account_private.remove_withdrawing_push_subscriptions();
