import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

/** 값에 맞는 연결이 없으면 null. 호출하는 쪽이 모양(isFeedToken)을 먼저 확인한다. */
export async function getCalendarFeedSaved(token: string) {
  const client = createAdminClient();
  const feed = await client
    .from('calendar_feeds')
    .select('user_id')
    .eq('token', token)
    .maybeSingle<{ user_id: string }>();
  if (feed.error) throw new Error(`캘린더 연결 조회 실패: ${feed.error.message}`);
  if (!feed.data) return null;
  const saved = await client
    .from('saved_housing_notices')
    .select('notice_slug')
    .eq('user_id', feed.data.user_id)
    .order('saved_at', { ascending: false })
    .returns<{ notice_slug: string }[]>();
  if (saved.error) throw new Error(`저장한 공고 조회 실패: ${saved.error.message}`);
  return saved.data ?? [];
}
