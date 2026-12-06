begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(19);

insert into public.myhome_catalog (id, snapshot) values (1, '{
  "fetchedAt":"2026-12-06T00:00:00Z",
  "notices":[{"slug":"rent-1","pdfStatus":"parsed","pdfHash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "pdfUrl":"https://example.org/current.pdf"}]
}') on conflict (id) do update set snapshot = excluded.snapshot;

create function pg_temp.publish(sections jsonb, pending text[] default '{}')
returns text language sql as $$
  select public.publish_myhome_detail(
    'rent-1', '{"pdf":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","annexes":[],"revision":null}',
    jsonb_build_object('pdfUrl', 'https://example.org/current.pdf', 'sections', sections),
    pending, '{}', false
  );
$$;

select is(pg_temp.publish('{"schedule":{"rows":[{"cells":["17:00"]}]}}'), 'published', 'publishes the first approved section');
select is(pg_temp.publish('{"qualification":{"rows":[{"cells":["신혼부부"]}]}}'), 'published', 'publishes another section independently');
set local role anon;
select is((public.read_myhome_detail('rent-1')->'sections'->'schedule'->'rows'->0->'cells'->>0), '17:00', 'publishing qualifications preserves the schedule');
select is((public.read_myhome_detail('rent-1')->'sections'->'qualification'->'rows'->0->'cells'->>0), '신혼부부', 'new approval is visible without an app deployment');
select ok(not has_table_privilege('anon', 'public.myhome_detail_work', 'select'), 'operating records are private');
select ok(not has_function_privilege('anon',
  'public.publish_myhome_detail(text,jsonb,jsonb,text[],jsonb,boolean)', 'execute'),
  'public readers cannot publish');
select is(public.read_myhome_detail('rent-1', '{"pdf":"race"}'), null::jsonb,
  'a request already rendering a different catalog version cannot mix in newer details');
reset role;

select is(pg_temp.publish('{"qualification":{"rows":[{"cells":["신혼부부"]}]}}'), 'published',
  'the same approval is safe to retry');
select is((select count(*) from public.myhome_detail_work where slug = 'rent-1'), 2::bigint,
  'retries do not duplicate operating records');
do $$ begin
  perform pg_temp.publish('{"supply":{"partial":true,"rows":[{"id":"complex-a","cells":["A-1"]}]}}');
  perform pg_temp.publish('{"supply":{"partial":true,"rows":[{"id":"complex-b","cells":["A-3"]}]}}');
end $$;
select is(jsonb_array_length(public.read_myhome_detail('rent-1')->'sections'->'supply'->'rows'),
  2, 'a partial supply approval keeps other approved housing rows from the same version');

select is(public.publish_myhome_detail(
  'rent-1', '{"pdf":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","annexes":[],"revision":null}',
  '{"pdfUrl":"https://example.org/current.pdf","sections":{"schedule":{"rows":[{"cells":["old"]}]},"documents":{"rows":[{"cells":["신청서"]}]}}}',
  '{}', '{}', true
), 'published', 'the import adds missing sections even when the recruitment already has approvals');
select is(public.read_myhome_detail('rent-1')->'sections'->'schedule'->'rows'->0->'cells'->>0,
  '17:00', 'the import retains the existing schedule approval');

update public.myhome_catalog
set snapshot = jsonb_set(snapshot, '{notices,0,pdfAnnexPending}', 'true')
where id = 1;
select is(public.publish_myhome_detail(
  'rent-1', '{"pdf":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","annexes":[],"revision":null,"annexPending":true}',
  '{"sections":{"rentTerms":{"rows":[{"cells":["보증금"]}]}}}',
  '{}', '{"reviews":{"rentTerms":{"independentOfMissingAnnex":true}}}', false
), 'held', 'a missing annex holds housing costs');
select is(public.publish_myhome_detail(
  'rent-1', '{"pdf":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","annexes":[],"revision":null,"annexPending":true}',
  '{"sections":{"schedule":{"rows":[{"cells":["17:00"]}]}}}',
  '{}', '{"reviews":{"schedule":{"independentOfMissingAnnex":true}}}', false
), 'published', 'an independently verified schedule can publish before the annex arrives');

update public.myhome_catalog
set snapshot = jsonb_set(
  jsonb_set(snapshot, '{notices,0,pdfStatus}', '"correction_pending"'),
  '{notices,0,pdfAnnexPending}', 'false'
)
where id = 1;
select is(public.read_myhome_detail('rent-1'), null::jsonb, 'hides the previous detail immediately on correction');
select is(pg_temp.publish('{"schedule":{"rows":[]}}'), 'stale', 'rejects a late job from the prior version');

update public.myhome_catalog
set snapshot = jsonb_set(
  jsonb_set(snapshot, '{notices,0,pdfStatus}', '"parsed"'),
  '{notices,0,documentRevision}', '"official-correction-2"'
) where id = 1;
select is(public.read_myhome_detail('rent-1'), null::jsonb, 'a confirmed revision with identical attachment hashes still invalidates prior approval');
create temporary table publication_baseline as
  select write_revision from public.myhome_catalog where id = 1;
select ok(public.replace_myhome_catalog(
  (select write_revision from publication_baseline), (select snapshot from public.myhome_catalog)
) is not null, 'each write advances the version even when fetchedAt is unchanged');
select is(public.replace_myhome_catalog(
  (select write_revision from publication_baseline),
  (select jsonb_set(snapshot, '{fetchedAt}', '"2026-12-06T02:00:00Z"') from public.myhome_catalog)
), null::uuid, 'a later timestamp cannot replace a catalog updated since the worker read it');

select * from finish();
rollback;
