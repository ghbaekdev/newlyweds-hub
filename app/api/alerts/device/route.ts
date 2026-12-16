import { DeviceOwnership, deviceOwnership } from '@/features/push-alerts/lib/deviceOwnership';

import { getDeviceOwner } from '@/entities/push-alerts/api/getDeviceOwner';
import { removePushSubscription } from '@/entities/push-alerts/api/removePushSubscription';

import { getAuthSiteUrl } from '@/shared/lib/supabase/authSiteUrl';
import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

const noStore = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * 이 브라우저의 구독이 지금 로그인한 사람의 것인지 답한다. 아니면 구독을 지운다.
 * 본문 `{ endpoint, release: true }`는 알림을 끄거나 로그아웃할 때 구독을 바로 지운다.
 */
export async function POST(request: Request) {
  if (request.headers.get('origin') !== getAuthSiteUrl()?.origin)
    return noStore({ error: '요청을 확인할 수 없어요.' }, 403);
  const body: unknown = await request.json().catch(() => null);
  const { endpoint, release } = (body ?? {}) as { endpoint?: unknown; release?: unknown };
  if (typeof endpoint !== 'string' || !endpoint || endpoint.length > 2048)
    return noStore({ error: '요청을 확인할 수 없어요.' }, 400);

  try {
    if (release === true) {
      await removePushSubscription(endpoint);
      return noStore({ ownership: DeviceOwnership.DROP });
    }
    const client = await getRequestAuthClient();
    if (!client) return noStore({ ownership: DeviceOwnership.KEEP });
    const [ownerId, { data, error }] = await Promise.all([
      getDeviceOwner(endpoint),
      client.auth.getUser(),
    ]);
    const ownership = deviceOwnership({
      ownerId,
      userId: data.user?.id ?? null,
      authError: error,
    });
    if (ownership === DeviceOwnership.DROP && ownerId !== null)
      await removePushSubscription(endpoint);
    return noStore({ ownership });
  } catch (error) {
    console.error('알림 기기 확인 실패:', error instanceof Error ? error.message : error);
    return noStore({ error: '지금은 확인할 수 없어요.' }, 503);
  }
}
