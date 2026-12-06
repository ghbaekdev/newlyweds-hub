create table public.myhome_detail_queue (
  slug text primary key,
  lease uuid,
  lease_until timestamptz,
  record jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.myhome_detail_queue enable row level security;
revoke all on public.myhome_detail_queue from public, anon, authenticated;
grant select, insert, update on public.myhome_detail_queue to service_role;

create function public.claim_myhome_detail(target text, token uuid)
returns jsonb language sql security definer set search_path = '' as $$
  insert into public.myhome_detail_queue as queue (slug, lease, lease_until)
    values (target, token, now() + interval '1 hour')
    on conflict (slug) do update set lease = excluded.lease, lease_until = excluded.lease_until
    where queue.lease_until is null or queue.lease_until <= now()
    returning record
$$;

create function public.update_myhome_detail_notice(
  target text, token uuid, expected_notice jsonb, next_notice jsonb
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  catalog_snapshot jsonb;
  position integer;
begin
  perform 1 from public.myhome_detail_queue
    where slug = target and lease = token and lease_until > now() for update;
  if not found then return false; end if;
  if next_notice->>'slug' is distinct from target then return false; end if;

  select snapshot into catalog_snapshot from public.myhome_catalog where id = 1 for update;
  select (ordinality - 1)::integer into position
    from jsonb_array_elements(catalog_snapshot->'notices') with ordinality entries(notice, ordinality)
    where notice->>'slug' = target and notice = expected_notice;
  if not found then return false; end if;

  update public.myhome_catalog
    set snapshot = jsonb_set(catalog_snapshot, array['notices', position::text], next_notice),
      write_revision = gen_random_uuid()
    where id = 1;
  return true;
end
$$;

-- Keep existing approvals and append only rows with a new identity.
create function public.merge_myhome_worker_sections(previous jsonb, incoming jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select previous || coalesce(jsonb_object_agg(entry.key, case
    when previous ? entry.key then
      jsonb_set(previous->entry.key, '{rows}',
        (previous->entry.key->'rows') || coalesce((
          select jsonb_agg(fresh.row order by fresh.position)
          from jsonb_array_elements(entry.value->'rows') with ordinality fresh(row, position)
          where not exists (
            select 1 from jsonb_array_elements(previous->entry.key->'rows') prior
            where coalesce(prior->>'id', (prior->'cells')::text)
              = coalesce(fresh.row->>'id', (fresh.row->'cells')::text)
              or prior->'cells' = fresh.row->'cells'
          )
        ), '[]'::jsonb))
    else entry.value end), '{}'::jsonb)
  from jsonb_each(incoming) entry
  where not (previous ? entry.key)
    or (previous->entry.key->>'partial' = 'true'
      and previous->entry.key->'headers' = entry.value->'headers')
$$;

revoke all on function public.merge_myhome_worker_sections(jsonb, jsonb)
  from public, anon, authenticated;

create or replace function public.publish_myhome_detail(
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
  if review_record->>'method' is distinct from 'verified-worker'
     and (approved_detail->'sections') ?| array['rentTerms', 'rent'] then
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
        when review_record->>'method' = 'verified-worker' then
          public.merge_myhome_worker_sections(existing.detail->'sections', excluded.detail->'sections')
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

create function public.publish_myhome_worker_detail(
  target text, token uuid, expected_version jsonb, approved_detail jsonb, review_record jsonb
)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.myhome_detail_queue
    where slug = target and lease = token and lease_until > now() for update;
  if not found then return 'stale'; end if;
  return public.publish_myhome_detail(target, expected_version, approved_detail, '{}', review_record, false);
end
$$;

create function public.myhome_detail_processing_report(as_of date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with targets as (
    select notice, coalesce(notice->>'officialSource', 'myhome') as provider,
      notice->>'kind' as kind, published.detail is not null as published,
      case when queue.record->'version' = public.myhome_document_version(notice)
        or (public.myhome_document_version(notice) is null and
            queue.record->>'sourceKey' = concat_ws('|', notice->>'officialUrl',
              notice->>'resolvedOfficialUrl', notice->>'detailUrl', notice->>'documentRevision'))
        then queue.record else '{}'::jsonb end as record,
      queue.lease_until > now() as running
    from public.myhome_catalog catalog
    cross join lateral jsonb_array_elements(catalog.snapshot->'notices') notice
    left join public.myhome_detail_queue queue on queue.slug = notice->>'slug'
    left join public.myhome_published_details published
      on published.recruitment_id = coalesce(notice->>'recruitmentId', notice->>'slug')
      and published.document_version = public.myhome_document_version(notice)
    where catalog.id = 1 and notice->>'duplicateOf' is null
  ), counts as (
    select provider, kind, count(*) as targets,
      count(*) filter (where published and record->>'status' is distinct from 'complete') as partial,
      count(*) filter (where record->>'status' = 'complete') as completed,
      count(*) filter (where notice->>'pdfStatus' = 'cancelled') as cancelled,
      count(*) filter (where public.myhome_document_version(notice) is null
        and notice->>'pdfStatus' is distinct from 'cancelled') as waiting_for_source,
      count(*) filter (where record->>'status' = 'retry') as retry,
      count(*) filter (where record->>'status' = 'review') as review,
      count(*) filter (where running) as running
    from targets group by provider, kind
  )
  select jsonb_build_object(
    'asOf', as_of,
    'providers', coalesce((select jsonb_agg(to_jsonb(counts) order by provider, kind) from counts), '[]'),
    'review', coalesce((select jsonb_agg(jsonb_build_object(
      'slug', notice->>'slug', 'provider', provider, 'kind', kind,
      'officialUrl', coalesce(notice->>'resolvedOfficialUrl', notice->>'officialUrl'),
      'lastAttempt', record->>'lastAttempt', 'reason', record->>'reason',
      'fields', coalesce((
        select jsonb_object_agg(key, value - 'confirmed')
        from jsonb_each(record->'fields')
      ), '{}'::jsonb)) order by provider, notice->>'slug')
      from targets where record->>'status' = 'review' and notice->>'pdfStatus' is distinct from 'cancelled'), '[]')
  )
$$;

revoke all on function public.claim_myhome_detail(text, uuid) from public, anon, authenticated;
revoke all on function public.update_myhome_detail_notice(text, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.publish_myhome_worker_detail(text, uuid, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.myhome_detail_processing_report(date) from public, anon, authenticated;
grant execute on function public.claim_myhome_detail(text, uuid) to service_role;
grant execute on function public.update_myhome_detail_notice(text, uuid, jsonb, jsonb) to service_role;
grant execute on function public.publish_myhome_worker_detail(text, uuid, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.myhome_detail_processing_report(date) to service_role;
