grant execute on function public.read_myhome_detail(text, jsonb) to service_role;

create or replace function public.merge_myhome_worker_sections(previous jsonb, incoming jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select previous || coalesce(jsonb_object_agg(entry.key, case
    when previous ? entry.key then
      jsonb_set(previous->entry.key, '{rows}',
        coalesce((
          select jsonb_agg(
            case when fresh.row is null then prior.row
              else jsonb_set(prior.row, '{source}', prior.row->'source' || (fresh.row->'source')) ||
                case when fresh.row ? 'footnotes'
                  then jsonb_build_object('footnotes', fresh.row->'footnotes')
                  else '{}'::jsonb end
            end order by prior.position)
          from jsonb_array_elements(previous->entry.key->'rows') with ordinality prior(row, position)
          left join lateral (
            select candidate.row
            from jsonb_array_elements(entry.value->'rows') candidate(row)
            where entry.key in ('spreadsheetRent', 'incomeLimits')
              and not (prior.row->'source' ? 'table') and not (prior.row ? 'footnotes')
              and candidate.row->'source' ? 'table'
              and candidate.row->'cells' = prior.row->'cells'
              and candidate.row->'source'->>'documentHash' = prior.row->'source'->>'documentHash'
            limit 1
          ) fresh on true
        ), '[]'::jsonb) || coalesce((
          select jsonb_agg(fresh.row order by fresh.position)
          from jsonb_array_elements(entry.value->'rows') with ordinality fresh(row, position)
          where (previous->entry.key->>'partial' = 'true'
                or (entry.key in ('spreadsheetRent', 'incomeLimits') and fresh.row->'source' ? 'table'))
            and not exists (
              select 1 from jsonb_array_elements(previous->entry.key->'rows') prior
              where coalesce(prior->>'id', (prior->'cells')::text)
                = coalesce(fresh.row->>'id', (fresh.row->'cells')::text)
                or prior->'cells' = fresh.row->'cells'
                or (entry.key = 'spreadsheetRent'
                  and prior->'cells'->0 = fresh.row->'cells'->0
                  and prior->'cells'->1 = fresh.row->'cells'->1)
            )
        ), '[]'::jsonb))
    else entry.value end), '{}'::jsonb)
  from jsonb_each(incoming) entry
  where not (previous ? entry.key)
    or (previous->entry.key->'headers' = entry.value->'headers'
      and (previous->entry.key->>'partial' = 'true' or entry.key in ('spreadsheetRent', 'incomeLimits')))
$$;
