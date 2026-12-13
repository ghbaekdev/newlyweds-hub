-- Public read model of Applyhome sale notices, replaced once a day by scripts/applyhome/sync.mjs.
create table if not exists public.applyhome_sales (
  id smallint primary key check (id = 1),
  snapshot jsonb not null check (jsonb_typeof(snapshot -> 'notices') = 'array')
);

alter table public.applyhome_sales enable row level security;
revoke all on public.applyhome_sales from anon, authenticated;
grant select on public.applyhome_sales to anon, authenticated;
grant select, insert, update on public.applyhome_sales to service_role;

create policy "applyhome sales are publicly readable"
  on public.applyhome_sales for select
  to anon, authenticated
  using (true);
