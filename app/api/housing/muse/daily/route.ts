import { getMuseDailyInstructions } from '@/entities/housing-notices/api/getMuseDailyInstructions';

import { museFailure, museResponse, rejectMuseRequest } from '../_lib/museRequest';

/** Muse 예약이 매일 처음 읽는 주소. 순서와 주소를 여기서 내려주어 예약을 다시 걸지 않고 고친다. */
export async function GET(request: Request) {
  const rejected = rejectMuseRequest(request);
  if (rejected) return rejected;
  try {
    const address = (path: string) => new URL(path, request.url).href;
    return museResponse({
      instructions: await getMuseDailyInstructions(),
      syncUrl: address('/api/housing/muse/sync'),
      queueUrl: address('/api/housing/muse/queue'),
      alertsUrl: address('/api/alerts/send'),
    });
  } catch (error) {
    return museFailure(error);
  }
}
