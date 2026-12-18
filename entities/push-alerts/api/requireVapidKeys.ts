import 'server-only';

import { brand } from '@/shared/lib/brand';

/** 발송에 쓰는 VAPID 키. 없으면 던진다. 보낼 사람이 있을 때 먼저 확인한다. */
export function requireVapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey)
    throw new Error('VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY가 필요합니다.');
  return { subject: `mailto:${brand.contactEmail}`, publicKey, privateKey };
}
