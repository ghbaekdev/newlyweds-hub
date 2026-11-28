begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(2);
select has_table('public', 'saved_housing_notices');
select col_is_pk('public', 'saved_housing_notices', array['user_id', 'notice_slug']);
select * from finish();
rollback;
