import 'server-only';

import { getHousingDetails } from './getHousingDetails';
import { getHousingSubmissions } from './getHousingSubmissions';
import { getMyhomeCatalog } from './getMyhomeCatalog';

/** Muse 대기 목록과 결과 검사에 쓰는 최신 카탈로그·상세·제출 기록. 캐시를 건너뛴다. */
export async function getHousingQueueInput() {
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
