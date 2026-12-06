alter table public.myhome_catalog
  add column write_revision uuid not null default gen_random_uuid();

create table public.myhome_published_details (
  recruitment_id text primary key,
  document_version jsonb not null,
  detail jsonb not null
);

create table public.myhome_detail_work (
  work_id text primary key,
  slug text not null,
  phase text not null check (phase in ('candidate', 'review', 'approved', 'failed', 'held')),
  record jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.myhome_published_details enable row level security;
alter table public.myhome_detail_work enable row level security;
revoke all on public.myhome_published_details, public.myhome_detail_work from public, anon, authenticated;
grant select, insert, update on public.myhome_detail_work to service_role;

-- A download URL and the order of annex links can change while their bytes stay the same.
create function public.myhome_document_version(notice jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when notice->>'pdfStatus' in ('parsed', 'no_text')
    and coalesce(notice->>'pdfOriginalPending', 'false') = 'false'
    and notice->>'duplicateOf' is null
    and notice->>'pdfHash' ~ '^[a-f0-9]{64}$'
  then jsonb_build_object(
    'pdf', notice->>'pdfHash',
    'revision', notice->>'documentRevision',
    'annexes', coalesce((
      select jsonb_agg(hash order by hash collate "C")
      from (
        select distinct annex->>'pdfHash' as hash
        from jsonb_array_elements(coalesce(notice->'pdfAnnexes', '[]'::jsonb)) annex
      ) hashes
    ), '[]'::jsonb)
  ) || case when notice->>'pdfAnnexPending' = 'true'
    then '{"annexPending":true}'::jsonb else '{}'::jsonb end end
$$;

create function public.read_myhome_detail(notice_slug text, expected_version jsonb default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select published.detail
  from public.myhome_catalog catalog
  cross join lateral jsonb_array_elements(catalog.snapshot->'notices') notice
  join public.myhome_published_details published
    on published.recruitment_id = coalesce(notice->>'recruitmentId', notice->>'slug')
    and published.document_version = public.myhome_document_version(notice)
  where catalog.id = 1 and notice->>'slug' = notice_slug
    and (expected_version is null or published.document_version = expected_version)
$$;

create function public.merge_myhome_detail_sections(previous jsonb, incoming jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select previous || coalesce(jsonb_object_agg(entry.key, case
    when entry.value->>'partial' = 'true' and previous ? entry.key
      and previous->entry.key->'headers' is not distinct from entry.value->'headers'
    then jsonb_set(entry.value, '{rows}',
      coalesce((
        select jsonb_agg(old.row order by old.position)
        from jsonb_array_elements(previous->entry.key->'rows') with ordinality old(row, position)
        where not exists (
          select 1 from jsonb_array_elements(entry.value->'rows') new
          where coalesce(old.row->>'id', (old.row->'cells')::text)
            = coalesce(new->>'id', (new->'cells')::text)
        )
      ), '[]'::jsonb) || (entry.value->'rows'))
    else entry.value end), '{}'::jsonb)
  from jsonb_each(incoming) entry
$$;

create function public.publish_myhome_detail(
  notice_slug text,
  expected_version jsonb,
  approved_detail jsonb,
  held_sections text[],
  review_record jsonb,
  initial_import boolean
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  snapshot jsonb;
  notice jsonb;
  recruitment text;
begin
  -- Serialize against catalog replacement and other publishers.
  select catalog.snapshot into snapshot from public.myhome_catalog catalog where id = 1 for update;
  select item into notice from jsonb_array_elements(snapshot->'notices') item
    where item->>'slug' = notice_slug;

  if expected_version is null or expected_version is distinct from public.myhome_document_version(notice)
    or (initial_import and notice->>'pdfUrl' is distinct from approved_detail->>'pdfUrl') then
    return 'stale';
  end if;
  if jsonb_typeof(approved_detail->'sections') is distinct from 'object'
    or approved_detail->'sections' = '{}'::jsonb then
    raise exception 'No approved sections';
  end if;
  if expected_version->>'annexPending' = 'true' and (
    (approved_detail->'sections') ?| array['supply', 'rent', 'rentTerms', 'saleTerms', 'spreadsheetRent']
    or exists (
      select 1 from jsonb_object_keys(approved_detail->'sections') field
      where review_record->'reviews'->field->>'independentOfMissingAnnex' is distinct from 'true'
    )
  ) then
    return 'held';
  end if;
  recruitment := coalesce(notice->>'recruitmentId', notice_slug);
  if review_record->>'method' = 'automatic' and exists (
    select 1 from public.myhome_published_details
    where recruitment_id = recruitment and document_version = expected_version
      and (detail->'sections') ?| array['rentTerms', 'rent']
  ) then
    return 'existing';
  end if;
  if (approved_detail->'sections') ?| array['rentTerms', 'rent'] then
    held_sections := array_append(held_sections, 'spreadsheetRent');
  end if;

  insert into public.myhome_published_details as existing (recruitment_id, document_version, detail)
    values (recruitment, expected_version, approved_detail)
  on conflict (recruitment_id) do update set
    document_version = excluded.document_version,
    detail = case when existing.document_version = excluded.document_version then
      jsonb_set(excluded.detail, '{sections}',
        case when initial_import then
          (excluded.detail->'sections') || ((existing.detail->'sections') - held_sections)
        else public.merge_myhome_detail_sections(
          (existing.detail->'sections') - held_sections, excluded.detail->'sections')
        end)
      else excluded.detail end
    where not initial_import or existing.document_version <> excluded.document_version
      or not ((existing.detail->'sections') ?& array(
        select jsonb_object_keys(excluded.detail->'sections')
      ));

  if not found then return 'existing'; end if;

  insert into public.myhome_detail_work (work_id, slug, phase, record)
    values (notice_slug || '/published/' || md5(jsonb_build_array(expected_version, approved_detail, held_sections, review_record)::text),
      notice_slug, 'approved', review_record)
    on conflict (work_id) do nothing;

  if review_record ? 'workId' then
    update public.myhome_detail_work
      set phase = 'approved', updated_at = now(), record = record || review_record
      where work_id = review_record->>'workId' and slug = notice_slug;
  end if;

  return 'published';
end
$$;

-- Keep the latest catalog authoritative if two workers complete out of order.
create function public.replace_myhome_catalog(expected_revision uuid, next_snapshot jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  current_revision uuid;
  written_revision uuid := gen_random_uuid();
begin
  -- Also serialize the initial insert, when there is no catalog row to lock.
  perform pg_advisory_xact_lock(1613000, 1);
  select write_revision into current_revision
    from public.myhome_catalog where id = 1 for update;
  if current_revision is distinct from expected_revision then return null; end if;

  insert into public.myhome_catalog (id, snapshot, write_revision) values (1, next_snapshot, written_revision)
    on conflict (id) do update set snapshot = excluded.snapshot, write_revision = excluded.write_revision;
  return written_revision;
end
$$;

create function public.myhome_publication_status(as_of date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with targets as (
    select notice, detail->'sections' as sections
    from public.myhome_catalog catalog
    cross join lateral jsonb_array_elements(catalog.snapshot->'notices') notice
    left join public.myhome_published_details published
      on published.recruitment_id = coalesce(notice->>'recruitmentId', notice->>'slug')
      and published.document_version = public.myhome_document_version(notice)
    where catalog.id = 1 and notice->>'duplicateOf' is null
      and notice->>'kind' = '임대'
      and concat(notice->>'title', ' ', notice->>'supplyType') ~ '신혼|신생아|예비부부|미리내집|행복\s*주택'
      and coalesce(notice->>'endsOn', '9999-12-31') >= as_of::text
      and notice->>'pdfStatus' <> 'cancelled'
  ), fields(name) as (
    values ('supply'), ('rentTerms'), ('spreadsheetRent'), ('stages'), ('qualification'),
      ('incomeLimits'), ('assetLimits'), ('selection'), ('documents'), ('instructions')
  ), counts as (
    select fields.name,
      count(notice) filter (where sections ? fields.name) as published,
      count(notice) filter (
        where coalesce((sections->fields.name->>'partial')::boolean, false)
      ) as partial,
      count(notice) filter (
        where not coalesce(sections ? fields.name, false)
          and (notice->>'pdfStatus' = 'failed' or notice->>'documentFailedAt' is not null)
      ) as failed,
      count(notice) filter (
        where not coalesce(sections ? fields.name, false)
          and notice->>'pdfStatus' <> 'failed' and notice->>'documentFailedAt' is null
      ) as held
    from fields left join targets on true
    group by fields.name
  )
  select jsonb_build_object(
    'sections', (select jsonb_object_agg(name, to_jsonb(counts) - 'name') from counts),
    'work', coalesce((
      select jsonb_object_agg(phase, total)
      from (select phase, count(*) as total from public.myhome_detail_work group by phase) phases
    ), '{}'::jsonb)
  )
$$;

revoke all on function public.myhome_document_version(jsonb) from public, anon, authenticated;
revoke all on function public.merge_myhome_detail_sections(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.replace_myhome_catalog(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.read_myhome_detail(text, jsonb) from public, anon, authenticated;
revoke all on function public.publish_myhome_detail(text, jsonb, jsonb, text[], jsonb, boolean)
  from public, anon, authenticated;
revoke all on function public.myhome_publication_status(date) from public, anon, authenticated;
grant execute on function public.read_myhome_detail(text, jsonb) to anon, authenticated;
grant execute on function public.publish_myhome_detail(text, jsonb, jsonb, text[], jsonb, boolean)
  to service_role;
grant execute on function public.myhome_publication_status(date) to service_role;
grant execute on function public.replace_myhome_catalog(uuid, jsonb) to service_role;
