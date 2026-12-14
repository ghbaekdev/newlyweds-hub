import type { NextRequest } from 'next/server';

import { createAuthResponse } from '@/features/account-sessions/model/authResponse';

import { AuthIssue, loginPath } from '@/shared/lib/auth/loginPath';
import { getAuthSiteUrl } from '@/shared/lib/supabase/authSiteUrl';

export async function POST(request: NextRequest) {
  const site = getAuthSiteUrl();
  const { redirect, client } = createAuthResponse(request, site?.protocol === 'https:');
  const failure = loginPath(undefined, AuthIssue.SIGN_OUT_FAILED);
  if (!site || request.headers.get('origin') !== site.origin) return redirect(failure);

  try {
    const result = await client()?.auth.signOut({ scope: 'local' });
    return redirect(result && !result.error ? '/' : failure);
  } catch {
    return redirect(failure);
  }
}
