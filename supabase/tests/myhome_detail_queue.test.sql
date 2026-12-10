begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into public.myhome_catalog (id, snapshot) values (1, '{
  "notices":[{"slug":"sale-1","officialSource":"gh","kind":"분양","pdfStatus":"parsed",
    "pdfHash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}]
}') on conflict (id) do update set snapshot = excluded.snapshot;

create function pg_temp.publish(token uuid, version jsonb, sections jsonb)
returns text language sql as $$
  select public.publish_myhome_worker_detail(
    'sale-1', token, version, jsonb_build_object('sections', sections), '{"method":"verified-worker"}'
  )
$$;
create function pg_temp.version()
returns jsonb language sql as $$
  select '{"pdf":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","annexes":[],"revision":null}'::jsonb
$$;

select ok(not has_table_privilege('anon','public.myhome_detail_queue','select'), 'queue state is private');
select is(public.claim_myhome_detail('sale-1', '00000000-0000-0000-0000-000000000001'), '{}'::jsonb, 'worker acquires a lease');
select is(public.claim_myhome_detail('sale-1', '00000000-0000-0000-0000-000000000002'), null::jsonb, 'another worker cannot run concurrently');
select is(pg_temp.publish('00000000-0000-0000-0000-000000000001', pg_temp.version(),
  '{"saleTerms":{"partial":true,"headers":["분양가"],"rows":[{"id":"a","cells":["100원"]}]}}'),
  'published', 'first confirmed price publishes');
update public.myhome_detail_queue
  set lease_until = now() - interval '1 second',
  record = jsonb_build_object('status', 'retry', 'version', pg_temp.version())
  where slug = 'sale-1';
select is(public.claim_myhome_detail('sale-1', '00000000-0000-0000-0000-000000000002')->>'status',
  'retry', 'new worker resumes saved state after lease expiry');
select is(pg_temp.publish('00000000-0000-0000-0000-000000000001', pg_temp.version(),
  '{"saleTerms":{"partial":true,"headers":["분양가"],"rows":[{"id":"a","cells":["999원"]}]}}'),
  'stale', 'expired worker cannot publish');
select is(pg_temp.publish('00000000-0000-0000-0000-000000000002', pg_temp.version(),
  '{"saleTerms":{"partial":true,"headers":["분양가"],"rows":[{"id":"a","cells":["999원"]},{"id":"b","cells":["200원"]}]}}'),
  'published', 'verified additions publish in the current version');
select is(public.read_myhome_detail('sale-1')->'sections'->'saleTerms'->'rows',
  '[{"id":"a","cells":["100원"]},{"id":"b","cells":["200원"]}]'::jsonb,
  'same-version retry preserves verified rows and appends new verified rows');
select is(public.myhome_detail_processing_report(current_date)->'providers'->0->>'partial',
  '1', 'report counts partial sale publications');
select ok(public.update_myhome_detail_notice(
  'sale-1', '00000000-0000-0000-0000-000000000002',
  (select snapshot->'notices'->0 from public.myhome_catalog where id=1),
  '{"slug":"sale-1","kind":"분양","pdfStatus":"cancelled"}'
), 'current worker can mark an official cancellation');
select is(public.read_myhome_detail('sale-1'), null::jsonb, 'cancellation immediately hides sale terms');

select ok(has_function_privilege('service_role', 'public.read_myhome_detail(text,jsonb)', 'execute'),
  'worker can confirm public detail through the same versioned read');
select is(
  public.merge_myhome_worker_sections(
    '{"incomeLimits":{"headers":["소득"],"rows":[{"id":"existing","cells":["100원"],"source":{"documentHash":"a","href":"https://example.org/a#page=2"}},{"id":"prior","cells":["150원"]}]}}',
    '{"incomeLimits":{"partial":true,"headers":["소득"],"rows":[{"cells":["100원"],"source":{"documentHash":"a","href":"https://example.org/a#page=4","table":{"row":1}},"footnotes":[{"text":"각주"}]},{"id":"prior","cells":["999원"],"source":{"table":{"row":2}}},{"cells":["200원"],"source":{"table":{"row":3}}}]}}'
  )->'incomeLimits'->'rows',
  '[{"id":"existing","cells":["100원"],"source":{"documentHash":"a","href":"https://example.org/a#page=4","table":{"row":1}},"footnotes":[{"text":"각주"}]},{"id":"prior","cells":["150원"]},{"cells":["200원"],"source":{"table":{"row":3}}}]'::jsonb,
  'versioned table publication preserves old approvals and confirms evidence on the same section'
);
select is(
  public.merge_myhome_worker_sections(
    '{"incomeLimits":{"headers":["소득"],"rows":[{"cells":["100원"],"source":{"documentHash":"a","table":{"row":1}}}]}}',
    '{"incomeLimits":{"partial":true,"headers":["소득"],"rows":[{"cells":["100원"],"source":{"documentHash":"b","table":{"row":2}}}]}}'
  )->'incomeLimits'->'rows'->0->'source'->>'documentHash',
  'a', 'replays cannot replace an approved source'
);

select * from finish();
rollback;
