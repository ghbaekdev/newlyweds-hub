/** Supabase가 `auth.identities.provider`에 저장하는 값. 네이버는 커스텀 OIDC 공급자다. */
export const AuthProvider = {
  KAKAO: 'kakao',
  NAVER: 'custom:naver',
} as const;

export type AuthProvider = (typeof AuthProvider)[keyof typeof AuthProvider];

export const AuthProviderLabel: Record<AuthProvider, string> = {
  [AuthProvider.KAKAO]: '카카오',
  [AuthProvider.NAVER]: '네이버',
};

export type Account = { id: string; provider: AuthProvider; providerId: string };
