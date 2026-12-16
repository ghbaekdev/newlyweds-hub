import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

/** 이 기기의 구독을 가진 사람. 등록된 적이 없으면 null */
export async function getDeviceOwner(endpoint: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from('push_subscriptions')
    .select('user_id')
    .eq('endpoint', endpoint)
    .maybeSingle<{ user_id: string }>();
  if (error) throw new Error('알림 기기를 조회할 수 없어요.');
  return data?.user_id ?? null;
}
