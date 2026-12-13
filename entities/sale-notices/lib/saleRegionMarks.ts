import type { HouseholdProfile } from '../../household-profiles/model/types';
import { matchNoticeRegions } from '../../housing-notices/lib/matchNoticeRegions.ts';
import { SaleRegionMark } from '../model/types.ts';

type Household = Pick<
  HouseholdProfile,
  'desired_regions' | 'applicant_residence_province' | 'partner_residence_province'
>;

/** 희망 지역과 거주 지역 표시. 신청 자격을 뜻하지 않는다. */
export function saleRegionMarks(household: Household | null, regions: string[]): SaleRegionMark[] {
  if (!household) return [];
  const provinces = regions.map((region) => region.split('|')[0]);
  const lives = [household.applicant_residence_province, household.partner_residence_province].some(
    (province) => province !== null && provinces.includes(province),
  );
  return [
    ...(matchNoticeRegions(household.desired_regions, regions).matched.length
      ? [SaleRegionMark.DESIRED]
      : []),
    ...(lives ? [SaleRegionMark.RESIDENCE] : []),
  ];
}
