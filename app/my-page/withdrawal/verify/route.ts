import type { NextRequest } from 'next/server';

import { createAuthResponse } from '@/features/account-sessions/model/authResponse';
import {
  WithdrawalIssue,
  withdrawalIssuePath,
  withdrawalStatusPath,
} from '@/features/account-withdrawals/lib/withdrawalPaths';
import {
  signWithdrawalToken,
  WithdrawalTokenKind,
  withdrawalTokenLifetime,
} from '@/features/account-withdrawals/lib/withdrawalToken';
import {
  createReauthentication,
  getReauthenticationConfig,
} from '@/features/account-withdrawals/model/reauthentication';
import {
  withdrawalCookieOptions,
  withdrawalFlowCookie,
} from '@/features/account-withdrawals/model/withdrawalCookies';

import { getWithdrawalSession } from '@/entities/account-withdrawals/api/getWithdrawalSession';
import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { isActiveServiceAccount } from '@/entities/accounts/api/isActiveServiceAccount';

import { getAuthSiteUrl } from '@/shared/lib/supabase/authSiteUrl';

export async function POST(request: NextRequest) {
  const site = getAuthSiteUrl();
  const secure = site?.protocol === 'https:';
  const { response, redirect, client } = createAuthResponse(request, secure);
  const failure = withdrawalIssuePath(WithdrawalIssue.VERIFICATION_FAILED);
  if (!site || request.headers.get('origin') !== site.origin) return redirect(failure);

  const account = await getWithdrawalSession();
  if (!account) return redirect('/login');

  const config = getReauthenticationConfig(account.provider);
  if (!config || !process.env.SUPABASE_WITHDRAWAL_SECRET_KEY) return redirect(failure);
  if (await isWithdrawalPending()) return redirect(withdrawalStatusPath);
  if (!(await isActiveServiceAccount(client()))) return redirect(failure);

  const { url, nonce, state, startedAt } = createReauthentication(config);
  response.cookies.set(
    withdrawalFlowCookie,
    await signWithdrawalToken(
      { kind: WithdrawalTokenKind.CHALLENGE, nonce, state, startedAt },
      account,
      config.signingKey,
    ),
    withdrawalCookieOptions(secure, withdrawalTokenLifetime),
  );

  return redirect(url.href);
}
