-- 네이버는 Supabase 커스텀 OIDC 공급자라 identity의 provider가 'custom:naver'로 저장된다.
-- 지원하는 공급자 하나로만 가입한 계정을 서비스 계정으로 본다.
create function account_private.has_service_identity(target_user_id uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select count(*) = 1 and count(*) filter (where provider in ('kakao', 'custom:naver')) = 1
    from auth.identities
    where user_id = target_user_id;
$$;

revoke all on function account_private.has_service_identity(uuid)
  from public, anon, authenticated, service_role;

create or replace function public.is_active_service_account()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  with claims as (
    select auth.uid() as user_id, auth.jwt()->>'session_id' as session_id
  )
  select exists (
    select 1 from auth.sessions as session cross join claims
    where session.id = case
      when claims.session_id ~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'
      then claims.session_id::uuid
    end
      and session.user_id = claims.user_id
      and account_private.has_service_identity(claims.user_id)
      and not exists (
        select 1 from account_private.withdrawals as withdrawal
        where withdrawal.user_id = claims.user_id
      )
  );
$$;

create or replace function public.request_account_withdrawal(
  target_user_id uuid, target_session_id uuid, target_provider_id text, receipt_hash text
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  prior account_private.withdrawals%rowtype;
  job_id uuid;
begin
  if target_user_id is null or receipt_hash is null or receipt_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(target_user_id::text, 20261128)
  );

  select withdrawal.* into prior
    from account_private.withdrawals as withdrawal
    join account_private.withdrawal_receipts as receipt on receipt.withdrawal_id = withdrawal.id
    where receipt.hash = receipt_hash;

  if found then
    if prior.completed_at is not null then return 'completed'; end if;
    if prior.user_id = target_user_id then return 'pending'; end if;
    return null;
  end if;

  perform 1 from auth.users where id = target_user_id for update;
  if not found or not account_private.has_service_identity(target_user_id) then return null; end if;

  -- Bind confirmation to the same still-live session and provider identity
  -- checked by the application, even when sign-out races the confirmation.
  perform 1
    from auth.sessions as session
    join auth.identities as identity on identity.user_id = session.user_id
    where session.id = target_session_id
      and session.user_id = target_user_id
      and identity.provider_id = target_provider_id
    for share of session, identity;
  if not found then return null; end if;

  select id into job_id from account_private.withdrawals where user_id = target_user_id;
  -- A conflicting receipt aborts this subtransaction, including any new job.
  begin
    if job_id is null then
      insert into account_private.withdrawals (user_id) values (target_user_id)
        returning id into job_id;
    end if;
    insert into account_private.withdrawal_receipts (hash, withdrawal_id) values (receipt_hash, job_id);
  exception when unique_violation then
    return null;
  end;

  return 'pending';
end;
$$;

drop function account_private.has_kakao_identity(uuid);
