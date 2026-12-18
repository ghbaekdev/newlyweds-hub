import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import { newFeedToken } from '../lib/feedToken';

/** 새 값으로 바꿔 돌려준다. 처음 연결과 다시 만들기를 함께 맡고, 이전 주소는 바로 끊긴다. */
export async function issueCalendarFeedToken(userId: string): Promise<string> {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('캘린더를 연결할 수 없어요.');
  const token = newFeedToken();
  const { error } = await client
    .from('calendar_feeds')
    .upsert(
      { user_id: userId, token, created_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    );
  if (error) throw new Error('캘린더를 연결할 수 없어요.');
  return token;
}
