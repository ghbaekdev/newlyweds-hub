import { getNoticeSyncStatus } from '@/entities/housing-notices/api/getNoticeSyncStatus';
import { startNoticeSync } from '@/entities/housing-notices/api/startNoticeSync';
import { NoticeSyncStatus } from '@/entities/housing-notices/lib/noticeSyncStatus';

import { museFailure, museResponse, rejectMuseRequest } from '../_lib/museRequest';

/** 공고 수집을 시작한다. 이미 돌고 있으면 새로 띄우지 않고 그 실행을 기다리게 한다. */
export async function POST(request: Request) {
  const rejected = rejectMuseRequest(request);
  if (rejected) return rejected;
  try {
    if ((await getNoticeSyncStatus()) !== NoticeSyncStatus.RUNNING) await startNoticeSync();
    return museResponse({ status: NoticeSyncStatus.RUNNING });
  } catch (error) {
    return museFailure(error);
  }
}

/** 가장 최근 공고 수집의 상태 */
export async function GET(request: Request) {
  const rejected = rejectMuseRequest(request);
  if (rejected) return rejected;
  try {
    return museResponse({ status: await getNoticeSyncStatus() });
  } catch (error) {
    return museFailure(error);
  }
}
