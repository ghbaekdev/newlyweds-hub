import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import { parseHousingConditions } from '../lib/parseHousingConditions';
import type { HouseholdProfile } from '../model/types';

const profileFields =
  'desired_regions, applicant_monthly_income_krw, partner_monthly_income_krw, applicant_home_ownership, partner_home_ownership, applicant_residence_province, applicant_residence_district, applicant_residence_since, partner_residence_province, partner_residence_district, partner_residence_since, marriage_status, marriage_registered_on, household_size';

export async function getHouseholdProfile(userId: string): Promise<HouseholdProfile | null> {
  const supabase = await getRequestAuthClient();
  if (!supabase) throw new Error('가구 조건을 조회할 수 없어요.');

  const result = await supabase
    .from('household_profiles')
    .select(`${profileFields}, housing_conditions`)
    .eq('user_id', userId)
    .maybeSingle<HouseholdProfile>();

  if (result.error?.code === '42703' && result.error.message.includes('housing_conditions')) {
    const legacy = await supabase
      .from('household_profiles')
      .select(profileFields)
      .eq('user_id', userId)
      .maybeSingle<HouseholdProfile>();
    if (legacy.error) throw new Error('가구 조건을 조회할 수 없어요.');
    return legacy.data;
  }
  if (result.error) throw new Error('가구 조건을 조회할 수 없어요.');
  if (!result.data) return null;
  const { housing_conditions, ...profile } = result.data;
  const conditions = parseHousingConditions(housing_conditions);
  return conditions == null ? profile : { ...profile, housing_conditions: conditions };
}
