import type { NextRequest } from 'next/server';
import 'server-only';

import { AuthProvider } from '@/entities/accounts/model/types';

import { AuthIssue, loginPath } from '@/shared/lib/auth/loginPath';
import { getReturnPath } from '@/shared/lib/auth/returnPath';
import { getAuthSiteUrl } from '@/shared/lib/supabase/authSiteUrl';

import { createAuthResponse, returnPathCookie } from './authResponse';

const authorizationUrls: Record<AuthProvider, string> = {
  [AuthProvider.KAKAO]: 'https://kauth.kakao.com/oauth/authorize',
  [AuthProvider.NAVER]: 'https://nid.naver.com/oauth2/authorize',
};

/** 공급자 로그인 화면으로 보낸다. 돌아올 때는 공급자와 관계없이 /auth/callback이 받는다. */
export async function startSocialLogin(request: NextRequest, provider: AuthProvider) {
  const site = getAuthSiteUrl();
  const form = await request.formData().catch(() => null);
  const next = getReturnPath(form?.get('next'));
  const { response, redirect, client } = createAuthResponse(request, site?.protocol === 'https:');
  const failure = loginPath(next, AuthIssue.LOGIN_FAILED);
  if (!site || request.headers.get('origin') !== site.origin || !form) {
    return redirect(failure);
  }

  try {
    const supabase = client();
    if (!supabase) return redirect(failure);

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: new URL('/auth/callback', site).href },
    });
    if (error || !data.url) return redirect(failure);

    const authorization = await fetch(data.url, { cache: 'no-store', redirect: 'manual' });
    const location = authorization.headers.get('Location');
    if (authorization.status !== 302 || !location || !URL.canParse(location)) {
      return redirect(failure);
    }

    const target = new URL(location);
    if (`${target.origin}${target.pathname}` !== authorizationUrls[provider]) {
      return redirect(failure);
    }

    // Supabase's built-in Kakao provider adds scopes of its own.
    // Dropping them applies the consent items configured in Kakao Developers.
    // Naver must keep its scope: without `openid` it returns no ID token.
    if (provider === AuthProvider.KAKAO) target.searchParams.delete('scope');

    response.cookies.set(returnPathCookie, next, {
      path: '/auth/callback',
      maxAge: 600,
      httpOnly: true,
      sameSite: 'lax',
      secure: site.protocol === 'https:',
    });
    return redirect(target.href);
  } catch {
    return redirect(failure);
  }
}
