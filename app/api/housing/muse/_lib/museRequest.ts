import 'server-only';

import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getHousingSubmissions } from '@/entities/housing-notices/api/getHousingSubmissions';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';

import { hasBearerToken } from '@/shared/lib/api/hasBearerToken';

export function museResponse(body: object, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** 토큰이 맞으면 undefined, 아니면 돌려줄 응답 */
export function rejectMuseRequest(request: Request) {
  const secret = process.env.HOUSING_MUSE_TOKEN;
  if (!secret) return museResponse({ error: 'HOUSING_MUSE_TOKEN이 설정되지 않았어요.' }, 503);
  if (!hasBearerToken(request, secret))
    return museResponse({ error: '토큰을 확인해 주세요.' }, 401);
  return undefined;
}

export function museFailure(error: unknown) {
  console.error('Muse 요청 처리 실패', error);
  return museResponse({ error: '지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.' }, 503);
}

export async function readQueueInput() {
  const now = Date.now();
  const [catalog, details, submissions] = await Promise.all([
    getMyhomeCatalog(true),
    getHousingDetails(true),
    getHousingSubmissions(now),
  ]);
  // 로컬 파일로 대신 읽은 카탈로그는 최신 원문 버전을 보장하지 않는다.
  if (!catalog || catalog.verificationUnavailable)
    throw new Error('게시된 카탈로그를 읽지 못했어요.');
  return { notices: catalog.notices, details, now, ...submissions };
}
