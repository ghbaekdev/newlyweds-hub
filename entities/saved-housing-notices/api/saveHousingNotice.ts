import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import type { SavedHousingNotice } from '../model/types';

export async function saveHousingNotice(userId: string, notice: SavedHousingNotice) {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('관심 공고에 접근할 수 없어요.');
  const { error } = await client
    .from('saved_housing_notices')
    .upsert(
      { user_id: userId, ...notice },
      { onConflict: 'user_id,notice_slug', ignoreDuplicates: true },
    );
  if (error) throw new Error('관심 공고를 처리하지 못했어요.');
}
