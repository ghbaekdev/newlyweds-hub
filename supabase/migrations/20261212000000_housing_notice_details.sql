-- One row per notice: the detail written from its latest official documents.
-- Readers compare document_version with the catalog, so a corrected notice
-- hides the old detail until a new one replaces it.
create table public.housing_notice_details (
  notice_slug text primary key,
  document_version text not null,
  result jsonb not null check (
    (jsonb_typeof(result -> 'sections') = 'array' and jsonb_typeof(result -> 'facts') = 'object')
      is true
  ),
  organized_at timestamptz not null default now(),
  regions text[] not null default '{}',
  tenure text not null,
  target_groups text[] not null default '{}',
  application_opens_at timestamptz,
  application_closes_at timestamptz,
  deposit_min_krw bigint,
  deposit_max_krw bigint,
  monthly_rent_min_krw bigint,
  monthly_rent_max_krw bigint,
  -- Result of comparing the numbers with the documents. Null until checked.
  quality jsonb
);
create index housing_notice_details_organized_at on public.housing_notice_details (organized_at desc);

alter table public.housing_notice_details enable row level security;
revoke all on public.housing_notice_details from public, anon, authenticated;
grant select on public.housing_notice_details to anon, authenticated;
grant select, insert, update, delete on public.housing_notice_details to service_role;
create policy "housing notice details are publicly readable"
  on public.housing_notice_details for select to anon, authenticated
  using (true);

-- Every checked submission, kept for the retry limit and the operating report.
create table public.housing_detail_submissions (
  id bigint generated always as identity primary key,
  notice_slug text not null,
  document_version text not null,
  accepted boolean not null,
  errors jsonb not null default '[]',
  warnings jsonb not null default '[]',
  submitted_at timestamptz not null default now()
);
create index housing_detail_submissions_submitted_at
  on public.housing_detail_submissions (submitted_at desc);

alter table public.housing_detail_submissions enable row level security;
revoke all on public.housing_detail_submissions from public, anon, authenticated;
grant select, insert on public.housing_detail_submissions to service_role;
