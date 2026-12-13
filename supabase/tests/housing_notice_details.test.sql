begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

select has_column('public', 'housing_notice_details', 'schema_version', 'details carry a schema version');
select col_default_is('public', 'housing_notice_details', 'schema_version', '1', 'details default to schema 1');
select has_column('public', 'housing_detail_submissions', 'schema_version', 'submissions carry a schema version');
select col_default_is('public', 'housing_detail_submissions', 'schema_version', '1', 'submissions default to schema 1');

set local role service_role;
select lives_ok($$
  insert into public.housing_notice_details (notice_slug, document_version, result, tenure)
    values ('test-1', 'v1', '{"sections":[],"facts":{}}', '전세')
$$, 'the server publishes a detail');
select lives_ok($$
  insert into public.housing_detail_submissions (notice_slug, document_version, accepted)
    values ('test-1', 'v1', true)
$$, 'the server records a submission');

set local role anon;
select is((select document_version from public.housing_notice_details where notice_slug = 'test-1'),
  'v1', 'anyone reads a published detail');
select throws_ok($$
  insert into public.housing_notice_details (notice_slug, document_version, result, tenure)
    values ('test-2', 'v1', '{"sections":[],"facts":{}}', '전세')
$$, '42501', null, 'public readers cannot publish');
select throws_ok('delete from public.housing_notice_details', '42501', null,
  'public readers cannot delete');
select throws_ok('select * from public.housing_detail_submissions', '42501', null,
  'submission records are private');

select * from finish();
rollback;
