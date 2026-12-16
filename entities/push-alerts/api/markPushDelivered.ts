import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

/** 마지막으로 닿은 때를 남긴다. 알림은 이미 나갔으므로 실패해도 발송 결과를 바꾸지 않는다. */
export async function markPushDelivered(endpoints: string[]) {
  const { error } = await createAdminClient()
    .from('push_subscriptions')
    .update({ last_success_at: new Date().toISOString() })
    .in('endpoint', endpoints);
  if (error) console.error('알림 기기 기록 실패:', error.message);
}
