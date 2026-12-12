import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Authorization 헤더의 Bearer 토큰이 비밀값과 같은지 확인한다. 비밀값이 없으면 항상 거절한다. */
export function hasBearerToken(request: Request, secret: string | undefined) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  return Boolean(secret && token && timingSafeEqual(digest(token), digest(secret)));
}
