import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

export async function removeCalendarFeed(userId: string): Promise<void> {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('캘린더 연결을 끊을 수 없어요.');
  const { error } = await client.from('calendar_feeds').delete().eq('user_id', userId);
  if (error) throw new Error('캘린더 연결을 끊을 수 없어요.');
}
