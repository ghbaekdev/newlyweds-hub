begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(4);
select has_table('public', 'saved_housing_notices');
select col_is_pk('public', 'saved_housing_notices', array['user_id', 'notice_slug']);

insert into auth.users (id, aud, role) values
  ('af210000-0000-4000-8000-000000000001', 'authenticated', 'authenticated');
select lives_ok($$
  insert into public.saved_housing_notices (user_id, notice_slug, title, kind, location)
    values ('af210000-0000-4000-8000-000000000001', 'applyhome-1', 'sale notice', '분양', '서울')
$$, 'an Applyhome sale notice can be saved');
select throws_ok($$
  insert into public.saved_housing_notices (user_id, notice_slug, title, kind, location)
    values ('af210000-0000-4000-8000-000000000001', 'applyhome-x', 'sale notice', '분양', '서울')
$$, '23514', null, 'an Applyhome key needs a numeric id');

select * from finish();
rollback;
