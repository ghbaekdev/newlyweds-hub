import { sendAlerts } from '@/features/push-alerts/model/sendAlerts';

import { hasBearerToken } from '@/shared/lib/api/hasBearerToken';

export const maxDuration = 300;

const noStore = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** 오늘 보낼 알림을 보낸다. Muse 하루 작업의 마지막 단계와 19:00 예비 예약이 부른다. */
export async function POST(request: Request) {
  const secrets = [process.env.HOUSING_MUSE_TOKEN, process.env.ALERTS_SEND_TOKEN].filter(Boolean);
  if (secrets.length === 0) return noStore({ error: '발송 토큰이 설정되지 않았어요.' }, 503);
  if (!secrets.some((secret) => hasBearerToken(request, secret)))
    return noStore({ error: '토큰을 확인해 주세요.' }, 401);
  try {
    return noStore(await sendAlerts(Date.now()));
  } catch (error) {
    console.error('알림 발송 요청 실패', error);
    return noStore({ error: '지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.' }, 503);
  }
}
