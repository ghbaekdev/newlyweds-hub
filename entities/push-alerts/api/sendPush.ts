import 'server-only';
import { sendNotification, WebPushError } from 'web-push';

import { type PushDevice, PushResult } from '../model/types';
import { requireVapidKeys } from './requireVapidKeys';

const TIMEOUT = 10_000;

/** 기기 하나에 보낸다. 엔드포인트와 키는 로그에 남기지 않는다. */
export async function sendPush(
  { endpoint, p256dh, auth }: PushDevice,
  message: object,
  ttl: number,
): Promise<PushResult> {
  const vapidDetails = requireVapidKeys();
  try {
    await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
      vapidDetails,
      TTL: ttl,
      urgency: 'normal',
      timeout: TIMEOUT,
    });
    return PushResult.DELIVERED;
  } catch (error) {
    const status = error instanceof WebPushError ? error.statusCode : undefined;
    if (status === 404 || status === 410) return PushResult.GONE;
    console.error(`푸시 발송 실패: ${new URL(endpoint).hostname} ${status ?? '응답 없음'}`);
    return PushResult.FAILED;
  }
}
