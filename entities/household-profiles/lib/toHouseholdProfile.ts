import type { HouseholdProfile } from '../model/types';
import { toDesiredRegions } from './desiredRegions.ts';
import { parseHousingConditions } from './parseHousingConditions.ts';

export const householdProfileFields =
  'desired_regions, applicant_residence_province, applicant_residence_district, applicant_residence_since, partner_residence_province, partner_residence_district, partner_residence_since, marriage_status, marriage_registered_on, household_size, housing_conditions';

/** `household_profiles` 한 행을 지금 형식의 가구 조건으로 바꾼다. */
export function toHouseholdProfile(row: HouseholdProfile): HouseholdProfile {
  const { housing_conditions, desired_regions, ...rest } = row;
  const profile = { ...rest, desired_regions: toDesiredRegions(desired_regions ?? []) };
  const conditions = parseHousingConditions(housing_conditions);
  return conditions == null ? profile : { ...profile, housing_conditions: conditions };
}
