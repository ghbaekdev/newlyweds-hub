import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

export async function getHouseholdConditionDraft<T>(userId: string) {
  const supabase = await getRequestAuthClient();
  if (!supabase) throw new Error('조건 초안을 조회할 수 없어요.');
  const { data, error } = await supabase
    .from('household_condition_drafts')
    .select('version, draft')
    .eq('user_id', userId)
    .maybeSingle<{ version: string; draft: T | null }>();
  if (error) throw new Error('조건 초안을 조회할 수 없어요.');
  return data ?? { version: null, draft: null };
}
