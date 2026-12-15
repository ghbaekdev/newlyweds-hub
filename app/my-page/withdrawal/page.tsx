import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import WithdrawalLoading from '@/views/account-withdrawals/ui/WithdrawalLoading';
import WithdrawalView from '@/views/account-withdrawals/ui/WithdrawalView';

import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import {
  verifyWithdrawalToken,
  WithdrawalTokenKind,
} from '@/features/account-withdrawals/lib/withdrawalToken';
import { getReauthenticationConfig } from '@/features/account-withdrawals/model/reauthentication';
import { withdrawalFlowCookie } from '@/features/account-withdrawals/model/withdrawalCookies';

import { getWithdrawalSession } from '@/entities/account-withdrawals/api/getWithdrawalSession';
import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';

import { loginPath } from '@/shared/lib/auth/loginPath';

export default function WithdrawalPage({ searchParams }: PageProps<'/my-page/withdrawal'>) {
  return (
    <Suspense fallback={<WithdrawalLoading label="회원 탈퇴 정보를 확인하는 중이에요." />}>
      <WithdrawalContent searchParams={searchParams} />
    </Suspense>
  );
}

async function WithdrawalContent({
  searchParams,
}: Pick<PageProps<'/my-page/withdrawal'>, 'searchParams'>) {
  const account = await getWithdrawalSession();
  if (!account) redirect(loginPath());
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);

  const config = getReauthenticationConfig(account.provider);
  const store = await cookies();
  const token = config
    ? await verifyWithdrawalToken(
        store.get(withdrawalFlowCookie)?.value,
        account,
        config.signingKey,
      )
    : null;
  const { error } = await searchParams;
  return (
    <WithdrawalView
      provider={account.provider}
      available={Boolean(config && process.env.SUPABASE_WITHDRAWAL_SECRET_KEY)}
      verified={token?.kind === WithdrawalTokenKind.PROOF}
      issue={typeof error === 'string' ? error : undefined}
    />
  );
}
