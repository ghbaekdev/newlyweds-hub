import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { PushDevice } from '../model/types';

/** Supabase가 한 번에 돌려주는 최대 행 수 */
const PAGE = 1000;

/** 알림을 켠 기기를 사람별로 묶어 모두 돌려준다. */
export async function getAlertRecipients(): Promise<{ userId: string; devices: PushDevice[] }[]> {
  const client = createAdminClient();
  const devices = new Map<string, PushDevice[]>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from('push_subscriptions')
      .select('user_id, endpoint, p256dh, auth')
      .order('endpoint')
      .range(from, from + PAGE - 1)
      .returns<(PushDevice & { user_id: string })[]>();
    if (error) throw new Error(`알림 기기 조회 실패: ${error.message}`);
    for (const { user_id, ...device } of data)
      devices.set(user_id, [...(devices.get(user_id) ?? []), device]);
    if (data.length < PAGE) break;
  }
  return [...devices].map(([userId, list]) => ({ userId, devices: list }));
}
