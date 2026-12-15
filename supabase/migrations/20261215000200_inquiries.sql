-- Inquiries from the public contact form. Only the server writes here, with the
-- secret key after validation; the operator reads them in the Supabase dashboard.
-- Rows are not linked to accounts, so account withdrawal does not remove them.
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  category text not null
    check (category in ('notice_error', 'service_issue', 'suggestion', 'other')),
  email text not null check (char_length(email) between 3 and 254),
  message text not null check (char_length(message) between 10 and 2000),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

-- The hourly limits count recent rows, in total and per email.
create index inquiries_created_at_idx on public.inquiries (created_at desc);
create index inquiries_email_created_at_idx on public.inquiries (email, created_at desc);

alter table public.inquiries enable row level security;
revoke all on public.inquiries from public, anon, authenticated, service_role;
grant select, insert on public.inquiries to service_role;

-- The privacy policy promises deletion one year after submission.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'zipalim-inquiry-retention',
  '30 18 * * *',
  $$delete from public.inquiries where created_at < pg_catalog.now() - interval '1 year'$$
);
