import { type Account, AuthProvider } from '../model/types.ts';

type AuthUser = { id: string; identities?: { id: string; provider: string }[] };

/** 지원하는 공급자 하나로만 가입한 사용자만 서비스 계정으로 본다. DB의 has_service_identity와 같은 규칙이다. */
export function toAccount(user: AuthUser | null | undefined): Account | null {
  if (user?.identities?.length !== 1) return null;

  const [identity] = user.identities;
  const provider = Object.values(AuthProvider).find((value) => value === identity.provider);
  return provider ? { id: user.id, provider, providerId: identity.id } : null;
}
