import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

/** 엔드포인트는 그 브라우저만 아는 값이라, 로그인이 끊긴 뒤에도 아는 쪽이 지울 수 있게 한다. */
export async function removePushSubscription(endpoint: string) {
  const { error } = await createAdminClient()
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint);
  if (error) throw new Error('알림 기기를 지울 수 없어요.');
}
