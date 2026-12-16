import { sendAlerts } from '@/features/push-alerts/model/sendAlerts';

import { hasBearerToken } from '@/shared/lib/api/hasBearerToken';

export const maxDuration = 300;

const noStore = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** 오늘 보낼 알림을 보낸다. Muse 하루 작업의 마지막 단계가 부른다. */
export async function POST(request: Request) {
  const secret = process.env.HOUSING_MUSE_TOKEN;
  if (!secret) return noStore({ error: '발송 토큰이 설정되지 않았어요.' }, 503);
  if (!hasBearerToken(request, secret)) return noStore({ error: '토큰을 확인해 주세요.' }, 401);
  try {
    return noStore(await sendAlerts(Date.now()));
  } catch (error) {
    console.error('알림 발송 요청 실패', error);
    return noStore({ error: '지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.' }, 503);
  }
}
