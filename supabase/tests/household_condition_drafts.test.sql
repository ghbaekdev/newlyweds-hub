begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

select hasnt_column('public', 'household_profiles', 'applicant_monthly_income_krw', 'applicant_monthly_income_krw is replaced by a household answer');
select hasnt_column('public', 'household_profiles', 'partner_monthly_income_krw', 'partner_monthly_income_krw is replaced by a household answer');
select hasnt_column('public', 'household_profiles', 'applicant_home_ownership', 'applicant_home_ownership is replaced by a household answer');
select hasnt_column('public', 'household_profiles', 'partner_home_ownership', 'partner_home_ownership is replaced by a household answer');

insert into auth.users (id, aud, role) values
  ('af110000-0000-4000-8000-000000000001', 'authenticated', 'authenticated'),
  ('af110000-0000-4000-8000-000000000002', 'authenticated', 'authenticated');
insert into auth.identities (provider_id, user_id, identity_data, provider) values
  ('conditions-test-1', 'af110000-0000-4000-8000-000000000001', '{"sub":"conditions-test-1"}', 'kakao'),
  ('conditions-test-2', 'af110000-0000-4000-8000-000000000002', '{"sub":"conditions-test-2"}', 'kakao');
insert into auth.sessions (id, user_id) values
  ('af120000-0000-4000-8000-000000000001', 'af110000-0000-4000-8000-000000000001'),
  ('af120000-0000-4000-8000-000000000002', 'af110000-0000-4000-8000-000000000002');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"af110000-0000-4000-8000-000000000001","session_id":"af120000-0000-4000-8000-000000000001"}';
select is(public.write_household_condition_draft(
  null, 'af130000-0000-4000-8000-000000000001', '{"patch":{"desired_regions":["경기도"]},"nextStep":1}', null
), 'saved', 'the first question starts a draft');
select is((select count(*) from public.household_profiles), 0::bigint, 'a draft does not affect the applied profile');
select is(public.write_household_condition_draft(
  null, 'af130000-0000-4000-8000-000000000002', null, null
), 'conflict', 'a stale tab cannot overwrite the version');

select throws_ok($sql$
  select public.write_household_condition_draft(
    'af130000-0000-4000-8000-000000000001', 'af130000-0000-4000-8000-000000000002', null,
    '{"desired_regions":[],"household_size":-1}'
  )
$sql$, '23514', null, 'a profile constraint failure rolls back draft cleanup');
select is((select draft->>'nextStep' from public.household_condition_drafts), '1', 'draft survives a failed apply');
select is(public.write_household_condition_draft(
  'af130000-0000-4000-8000-000000000001', 'af130000-0000-4000-8000-000000000002', null,
  '{"user_id":"af110000-0000-4000-8000-000000000002","desired_regions":["경기도"],"housing_conditions":{"monthlyRentCapKrw":0}}'
), 'saved', 'the draft applies to the authenticated owner');
select is(public.write_household_condition_draft(
  'af130000-0000-4000-8000-000000000001', 'af130000-0000-4000-8000-000000000002', null, null
), 'saved', 'an already applied request can retry');

set local "request.jwt.claims" = '{"sub":"af110000-0000-4000-8000-000000000002","session_id":"af120000-0000-4000-8000-000000000002"}';
select is((select count(*) from public.household_condition_drafts), 0::bigint, 'another account cannot see the draft row');
reset role;
delete from auth.users where id = 'af110000-0000-4000-8000-000000000001';
select is((select count(*) from public.household_condition_drafts
  where user_id = 'af110000-0000-4000-8000-000000000001'), 0::bigint, 'account deletion clears draft state');

select * from finish();
rollback;
