import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import type { PushDevice } from '../model/types';

/** 이 브라우저를 로그인한 계정의 알림 기기로 등록한다. 다른 계정 것이었으면 주인을 바꾼다. */
export async function registerPushSubscription({ endpoint, p256dh, auth }: PushDevice) {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('알림 기기를 등록할 수 없어요.');
  const { error } = await client.rpc('register_push_subscription', {
    p_endpoint: endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
  });
  if (error) throw new Error('알림 기기를 등록할 수 없어요.');
}
