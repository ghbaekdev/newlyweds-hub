import type { NextRequest } from 'next/server';

import {
  createAuthResponse,
  returnPathCookie,
} from '@/features/account-sessions/model/authResponse';
import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';

import { AuthIssue, loginPath } from '@/shared/lib/auth/loginPath';
import { getReturnPath } from '@/shared/lib/auth/returnPath';
import { getAuthSiteUrl } from '@/shared/lib/supabase/authSiteUrl';

export async function GET(request: NextRequest) {
  const site = getAuthSiteUrl();
  const secure = site?.protocol === 'https:';
  const { response, redirect, client } = createAuthResponse(request, secure);
  const pending = request.cookies.get(returnPathCookie)?.value;
  const next = getReturnPath(pending);
  const params = request.nextUrl.searchParams;
  const code = params.get('code');

  function retry(issue: typeof AuthIssue.CANCELLED | typeof AuthIssue.LOGIN_FAILED) {
    // GoTrue may also send errors in the fragment. An empty fragment replaces it.
    return redirect(`${loginPath(next, issue)}#`);
  }

  if (pending && params.get('error') === 'access_denied' && !params.has('error_code')) {
    return retry(AuthIssue.CANCELLED);
  }
  if (!site || !pending || !code || params.has('error')) return retry(AuthIssue.LOGIN_FAILED);

  try {
    const supabase = client();
    if (!supabase) return retry(AuthIssue.LOGIN_FAILED);
    const result = await supabase.auth.exchangeCodeForSession(code);
    if (result?.data.session && !result.error) {
      response.cookies.set(returnPathCookie, '', { path: '/auth/callback', maxAge: 0, secure });
      return redirect((await isWithdrawalPending(supabase)) ? withdrawalStatusPath : next);
    }
  } catch {
    return retry(AuthIssue.LOGIN_FAILED);
  }

  return retry(AuthIssue.LOGIN_FAILED);
}
