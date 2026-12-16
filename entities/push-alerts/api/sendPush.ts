import 'server-only';
import { sendNotification, WebPushError } from 'web-push';

import { brand } from '@/shared/lib/brand';

import { type PushDevice, PushResult } from '../model/types';

const TIMEOUT = 10_000;

/** 발송에 쓰는 VAPID 키. 없으면 던진다. 보낼 사람이 있을 때 먼저 확인한다. */
export function requireVapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey)
    throw new Error('VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY가 필요합니다.');
  return { subject: `mailto:${brand.contactEmail}`, publicKey, privateKey };
}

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
