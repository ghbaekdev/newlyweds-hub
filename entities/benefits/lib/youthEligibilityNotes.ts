import {
  CurrentHousing,
  EmploymentStatusLabel,
  HomeOwnership,
  type HouseholdProfile,
} from '../../household-profiles/model/types.ts';
import { type Benefit, BenefitAudience } from '../model/types.ts';
import { isForAudience } from './benefitAudience.ts';

/** 태어난 해만 알아서 만 나이는 1년 범위다. [가장 어린 나이, 가장 많은 나이] */
function possibleAges(profile: HouseholdProfile | null | undefined, asOf: string) {
  const birthYear = profile?.housing_conditions?.applicantBirthYear;
  if (birthYear == null) return null;
  const oldest = Number(asOf.slice(0, 4)) - birthYear;
  return { youngest: oldest - 1, oldest };
}

function ageRange(min: number | null, max: number | null) {
  if (min !== null && max !== null) return `만 ${min}~${max}세`;
  return min !== null ? `만 ${min}세 이상` : `만 ${max}세 이하`;
}

export function youthEligibilityNotes(
  benefit: Benefit,
  profile: HouseholdProfile,
  asOf: string,
): string[] {
  if (!isForAudience(benefit, BenefitAudience.YOUTH)) return [];
  const notes: string[] = [];
  const conditions = profile.housing_conditions;
  const { age_min: min, age_max: max } = benefit;
  const ages = possibleAges(profile, asOf);
  if (
    ages &&
    (min !== null || max !== null) &&
    ((min !== null && ages.oldest < min) || (max !== null && ages.youngest > max))
  )
    notes.push(`저장한 출생 연도로는 나이 기준(${ageRange(min, max)})을 벗어나요`);
  if (benefit.homeless_required && conditions?.householdHomeOwnership === HomeOwnership.OWNED)
    notes.push('무주택 요건이 있는데 주택 소유로 저장했어요');
  const youth = benefit.eligibility?.youth;
  if (youth?.independent_required && conditions?.currentHousing === CurrentHousing.PARENTS)
    notes.push('부모님과 따로 살아야 신청할 수 있어요');
  const status = conditions?.employmentStatus;
  if (youth?.employment?.length && status && !youth.employment.includes(status))
    notes.push(
      `대상은 ${youth.employment.map((item) => EmploymentStatusLabel[item]).join('·')}이에요`,
    );
  if (youth?.sme_required && conditions?.smeEmployee === false)
    notes.push('중소기업 재직자만 신청할 수 있어요');
  if (youth?.parent_income_max_median_pct != null)
    notes.push(`원가구 소득 중위 ${youth.parent_income_max_median_pct}% 이하인지 확인해 주세요`);
  return notes;
}

/** 출생 연도로 청년(만 19~34세) 여부가 분명할 때만 답한다. */
export function inferLocalYouth(
  profile: HouseholdProfile | null | undefined,
  asOf: string,
): boolean | undefined {
  const ages = possibleAges(profile, asOf);
  if (!ages) return undefined;
  if (ages.youngest >= 19 && ages.oldest <= 34) return true;
  if (ages.youngest >= 40) return false;
  return undefined;
}
