import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import type { SavedHousingNotice } from '../model/types';

export async function getSavedHousingNotices(userId: string) {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('관심 공고에 접근할 수 없어요.');
  const { data, error } = await client
    .from('saved_housing_notices')
    .select('notice_slug, title, kind, location, official_url, official_snapshot, saved_at')
    .eq('user_id', userId)
    .order('saved_at', { ascending: false })
    .returns<SavedHousingNotice[]>();
  if (error) throw new Error('관심 공고를 처리하지 못했어요.');
  return data ?? [];
}
