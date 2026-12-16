export const DeviceOwnership = { KEEP: 'keep', DROP: 'drop' } as const;
export type DeviceOwnership = (typeof DeviceOwnership)[keyof typeof DeviceOwnership];

type Input = {
  /** 이 기기의 구독을 가진 사람 */
  ownerId: string | null;
  /** 지금 로그인한 사람 */
  userId: string | null;
  authError: { name: string; status?: number } | null;
};

/** 세션이 끝났다는 답인지. 인증 서버가 답하지 못한 것과 구분한다. */
function isSignedOut({ name, status }: NonNullable<Input['authError']>) {
  return name === 'AuthSessionMissingError' || status === 401 || status === 403;
}

/** 이 브라우저의 구독을 그대로 둘지 정한다. 로그인 상태를 확인하지 못했으면 알림을 끊지 않는다. */
export function deviceOwnership({ ownerId, userId, authError }: Input): DeviceOwnership {
  if (authError && !isSignedOut(authError)) return DeviceOwnership.KEEP;
  return userId !== null && ownerId === userId ? DeviceOwnership.KEEP : DeviceOwnership.DROP;
}
