import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

/** 캘린더를 연결한 적이 없으면 null */
export async function getCalendarFeedToken(userId: string): Promise<string | null> {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('캘린더 연결을 조회할 수 없어요.');
  const { data, error } = await client
    .from('calendar_feeds')
    .select('token')
    .eq('user_id', userId)
    .maybeSingle<{ token: string }>();
  if (error) throw new Error('캘린더 연결을 조회할 수 없어요.');
  return data?.token ?? null;
}
