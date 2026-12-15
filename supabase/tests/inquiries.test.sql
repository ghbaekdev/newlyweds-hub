begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

select has_table('public', 'inquiries', 'the inquiry table exists');
select is((select relrowsecurity from pg_class where oid = 'public.inquiries'::regclass), true,
  'row level security is on');
select is((select count(*)::int from cron.job where jobname = 'zipalim-inquiry-retention'), 1,
  'old inquiries are deleted on a schedule');

set local role service_role;
select lives_ok($$
  insert into public.inquiries (category, email, message)
    values ('notice_error', 'name@example.com', '접수 마감일이 원문과 달라요.')
$$, 'the server stores an inquiry');
select throws_ok($$
  insert into public.inquiries (category, email, message)
    values ('refund', 'name@example.com', '접수 마감일이 원문과 달라요.')
$$, '23514', null, 'unknown categories are rejected');
select throws_ok($$
  insert into public.inquiries (category, email, message)
    values ('other', 'name@example.com', '짧아요')
$$, '23514', null, 'short messages are rejected');

set local role anon;
select throws_ok('select * from public.inquiries', '42501', null, 'visitors cannot read inquiries');
select throws_ok($$
  insert into public.inquiries (category, email, message)
    values ('other', 'name@example.com', '서버를 거치지 않은 문의예요.')
$$, '42501', null, 'visitors cannot write directly');

set local role authenticated;
select throws_ok('select * from public.inquiries', '42501', null, 'members cannot read inquiries');
select throws_ok($$
  insert into public.inquiries (category, email, message)
    values ('other', 'name@example.com', '서버를 거치지 않은 문의예요.')
$$, '42501', null, 'members cannot write directly');

select * from finish();
rollback;
