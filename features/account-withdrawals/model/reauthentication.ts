import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createHash, randomBytes } from 'node:crypto';
import 'server-only';

import { AuthProvider } from '@/entities/accounts/model/types';

import { getAuthSiteUrl } from '@/shared/lib/supabase/authSiteUrl';

import { withdrawalPath } from '../lib/withdrawalPaths';

const endpoints = {
  [AuthProvider.KAKAO]: {
    issuer: 'https://kauth.kakao.com',
    authorizeUrl: 'https://kauth.kakao.com/oauth/authorize',
    tokenUrl: 'https://kauth.kakao.com/oauth/token',
    jwks: createRemoteJWKSet(new URL('https://kauth.kakao.com/.well-known/jwks.json')),
    hasAuthTime: true,
  },
  // Naver's ID token has no auth_time, so prompt=login asks for a fresh login
  // but the token cannot prove that one happened.
  [AuthProvider.NAVER]: {
    issuer: 'https://nid.naver.com',
    authorizeUrl: 'https://nid.naver.com/oauth2/authorize',
    tokenUrl: 'https://nid.naver.com/oauth2/token',
    jwks: createRemoteJWKSet(new URL('https://nid.naver.com/oauth2/jwks')),
    hasAuthTime: false,
  },
};

function getCredentials(provider: AuthProvider) {
  return provider === AuthProvider.KAKAO
    ? {
        clientId: process.env.KAKAO_REAUTH_CLIENT_ID,
        clientSecret: process.env.KAKAO_REAUTH_CLIENT_SECRET,
      }
    : {
        clientId: process.env.NAVER_REAUTH_CLIENT_ID,
        clientSecret: process.env.NAVER_REAUTH_CLIENT_SECRET,
      };
}

/** 가입한 공급자로 본인을 다시 확인할 때 쓰는 설정. 환경 변수가 없으면 null */
export function getReauthenticationConfig(provider: AuthProvider) {
  const site = getAuthSiteUrl();
  const { clientId, clientSecret } = getCredentials(provider);
  if (!site || !clientId || !clientSecret) return null;

  return {
    ...endpoints[provider],
    site,
    clientId,
    clientSecret,
    callback: new URL(`${withdrawalPath}/verify/callback`, site).href,
    signingKey: createHash('sha256')
      .update('newlyweds-hub:withdrawal:')
      .update(clientSecret)
      .digest(),
  };
}

type ReauthenticationConfig = NonNullable<ReturnType<typeof getReauthenticationConfig>>;

export function createReauthentication(config: ReauthenticationConfig) {
  const state = randomBytes(32).toString('base64url');
  const nonce = randomBytes(32).toString('base64url');
  const url = new URL(config.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.callback,
    response_type: 'code',
    prompt: 'login',
    state,
    nonce,
    scope: 'openid',
  }).toString();
  return { url, state, nonce, startedAt: Math.floor(Date.now() / 1000) };
}

/** 다시 로그인한 공급자 계정의 회원 식별값. 확인하지 못하면 null */
export async function verifyReauthentication(
  config: ReauthenticationConfig,
  code: string,
  challenge: { nonce: string; startedAt: number },
) {
  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.callback,
      code,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return null;

  const { id_token: idToken } = (await response.json()) as { id_token?: unknown };
  if (typeof idToken !== 'string') return null;

  const { payload } = await jwtVerify(idToken, config.jwks, {
    issuer: config.issuer,
    audience: config.clientId,
    algorithms: ['RS256'],
    requiredClaims: ['sub', 'iat', 'exp', 'nonce', ...(config.hasAuthTime ? ['auth_time'] : [])],
  });
  const verifiedAt = config.hasAuthTime ? payload.auth_time : payload.iat;
  const now = Math.floor(Date.now() / 1000);
  if (
    payload.nonce !== challenge.nonce ||
    typeof verifiedAt !== 'number' ||
    verifiedAt < challenge.startedAt - 10 ||
    verifiedAt > now + 10
  ) {
    return null;
  }

  return payload.sub ?? null;
}
