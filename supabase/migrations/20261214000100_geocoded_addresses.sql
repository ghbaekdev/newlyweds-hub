-- Shared address dictionary for the housing map. One row per normalized address.
-- Written by the server (Muse publish route and the daily geocode sync) with the
-- secret key; anyone may read it like the published notice details.
create table public.geocoded_addresses (
  address text primary key,
  status text not null check (status in ('found', 'not_found')),
  precision text check (precision in ('exact', 'approximate')),
  lat double precision,
  lng double precision,
  station_name text,
  station_distance_m int,
  attempts int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.geocoded_addresses enable row level security;
revoke all on public.geocoded_addresses from public, anon, authenticated;
grant select on public.geocoded_addresses to anon, authenticated;
grant select, insert, update, delete on public.geocoded_addresses to service_role;
create policy "geocoded addresses are publicly readable"
  on public.geocoded_addresses for select to anon, authenticated
  using (true);
