begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(7);

select has_table('public', 'geocoded_addresses', 'the address dictionary exists');
select col_is_pk('public', 'geocoded_addresses', 'address', 'one row per address');

set local role service_role;
select lives_ok($$
  insert into public.geocoded_addresses (address, status, precision, lat, lng, attempts)
    values ('서울특별시 서초구 방배동 1955', 'found', 'exact', 37.48, 126.98, 1)
$$, 'the server stores a geocoded address');
select throws_ok($$
  insert into public.geocoded_addresses (address, status) values ('x 1', 'maybe')
$$, '23514', null, 'status is found or not_found');

set local role anon;
select is((select precision from public.geocoded_addresses
  where address = '서울특별시 서초구 방배동 1955'), 'exact', 'anyone reads the dictionary');
select throws_ok($$
  insert into public.geocoded_addresses (address, status) values ('경기도 시흥시 거모동', 'not_found')
$$, '42501', null, 'public readers cannot write');
select throws_ok('delete from public.geocoded_addresses', '42501', null,
  'public readers cannot delete');

select * from finish();
rollback;
