import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import type { HouseholdProfile } from '../model/types';

export async function writeHouseholdConditionDraft(
  version: string | null,
  requestId: string,
  draft: object | null,
  profile: HouseholdProfile | null,
) {
  const supabase = await getRequestAuthClient();
  if (!supabase) throw new Error('조건 초안을 저장할 수 없어요.');
  const { data, error } = await supabase.rpc('write_household_condition_draft', {
    expected_version: version,
    request_version: requestId,
    next_draft: draft,
    applied_profile: profile,
  });
  if (error) throw new Error('조건 초안을 저장할 수 없어요.');
  return data as 'saved' | 'conflict' | 'unauthorized';
}
