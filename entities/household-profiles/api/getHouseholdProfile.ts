import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import { householdProfileFields, toHouseholdProfile } from '../lib/toHouseholdProfile';
import type { HouseholdProfile } from '../model/types';

export async function getHouseholdProfile(userId: string): Promise<HouseholdProfile | null> {
  const supabase = await getRequestAuthClient();
  if (!supabase) throw new Error('가구 조건을 조회할 수 없어요.');

  const result = await supabase
    .from('household_profiles')
    .select(householdProfileFields)
    .eq('user_id', userId)
    .maybeSingle<HouseholdProfile>();

  if (result.error) throw new Error('가구 조건을 조회할 수 없어요.');
  return result.data && toHouseholdProfile(result.data);
}
