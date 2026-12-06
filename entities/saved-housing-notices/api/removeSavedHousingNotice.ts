import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

export async function removeSavedHousingNotice(userId: string, slugs: string[]) {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('관심 공고에 접근할 수 없어요.');
  const { error } = await client
    .from('saved_housing_notices')
    .delete()
    .eq('user_id', userId)
    .in('notice_slug', slugs);
  if (error) throw new Error('관심 공고를 처리하지 못했어요.');
}
