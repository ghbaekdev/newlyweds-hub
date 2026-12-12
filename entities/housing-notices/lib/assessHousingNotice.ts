import type { HouseholdProfile } from '../../household-profiles/model/types';
import { HomeOwnership, MarriageStatus } from '../../household-profiles/model/types.ts';
import type { HousingFacts } from '../model/housingDetail';
import { HousingTarget, HousingTenure } from '../model/housingDetail.ts';
import type { AssessmentItem, HousingAssessment } from '../model/housingNotice';
import { AssessmentStatus } from '../model/housingNotice.ts';
import { formatKrw } from './formatHousingFacts.ts';
import { matchNoticeRegions } from './matchNoticeRegions.ts';

type Result = Pick<AssessmentItem, 'status' | 'reason'>;
type Range = { min: number | null; max: number | null };

const { ELIGIBLE, UNKNOWN, INELIGIBLE } = AssessmentStatus;
// 공고가 기준을 밝히지 않았을 때 쓰는 흔한 기준. 적합의 근거로만 쓰고 부적합의 근거로는 쓰지 않는다.
const NEWLYWED_YEARS = 7;
const YOUTH = { min: 19, max: 39 };
const SENIOR = { min: 65, max: null };
const newlywedTargets: HousingTarget[] = [HousingTarget.NEWLYWED, HousingTarget.ENGAGED];

const eligible = (reason: string): Result => ({ status: ELIGIBLE, reason });
const unknown = (reason: string): Result => ({ status: UNKNOWN, reason });
const ineligible = (reason: string): Result => ({ status: INELIGIBLE, reason });

const addYears = (date: string, years: number) =>
  `${Number(date.slice(0, 4)) + years}${date.slice(4)}`;
const hasPartner = ({ marriage_status: status }: HouseholdProfile) =>
  status === MarriageStatus.MARRIED || status === MarriageStatus.PROSPECTIVE;

/** 공고와 저장한 조건을 항목별로 비교한다. 값이 없거나 애매하면 부적합으로 보지 않는다. */
export function assessHousingNotice(
  facts: HousingFacts | null | undefined,
  profile: HouseholdProfile,
  asOf: string,
): HousingAssessment {
  if (!facts) return { status: UNKNOWN, items: [] };
  const results: [AssessmentItem['key'], string, Result | null][] = [
    ['region', '지역', assessRegion(facts, profile)],
    ['budget', '예산', assessBudget(facts, profile)],
    ['homeless', '무주택', assessHomeless(facts, profile)],
    ['income', '소득', assessIncome(facts, profile)],
    ['assets', '자산', assessAssets(facts, profile)],
    ['age', '나이', assessAge(facts, profile, asOf)],
    ['marriage', '혼인', assessMarriage(facts, profile, asOf)],
    ['target', '대상', assessTarget(facts, profile, asOf)],
    ['subscription', '청약통장', assessSubscription(facts, profile)],
  ];
  const items = results.flatMap(([key, label, result]) =>
    result ? [{ key, label, ...result }] : [],
  );
  const status =
    [INELIGIBLE, UNKNOWN].find((value) => items.some((item) => item.status === value)) ?? ELIGIBLE;
  return { status, items };
}

function assessRegion({ regions }: HousingFacts, { desired_regions: desired }: HouseholdProfile) {
  if (!desired.length) return unknown('희망 지역을 저장하지 않았어요');
  const { matched, approximate } = matchNoticeRegions(
    desired,
    regions.map(({ sido, sigungu }) => [sido, sigungu].filter(Boolean).join(' ')),
  );
  if (matched.length)
    return eligible(
      matched.length > 1 ? `${matched[0]} 외 ${matched.length - 1}곳 공급` : `${matched[0]} 공급`,
    );
  if (approximate.length) return unknown('세부 공급 지역을 공고에서 확인해 주세요');
  return ineligible('희망 지역에 공급하는 주택이 없어요');
}

function assessBudget({ tenure, costs }: HousingFacts, profile: HouseholdProfile) {
  if (tenure === HousingTenure.SALE) return unknown('분양가는 저장한 임대 예산과 비교하지 않아요');
  const conditions = profile.housing_conditions;
  const parts = [
    { label: '보증금', min: costs.depositMinKrw, cap: conditions?.depositCapKrw },
    { label: '월세', min: costs.monthlyRentMinKrw, cap: conditions?.monthlyRentCapKrw },
  ];
  const over = parts.filter(({ min, cap }) => min !== null && cap != null && min > cap);
  if (over.length)
    return ineligible(
      over
        .map(({ label, min, cap }) => `${label} 최저 ${formatKrw(min!)}, 한도 ${formatKrw(cap!)}`)
        .join(' · '),
    );
  const unsettled = parts.filter(({ min }) => min === null);
  if (unsettled.length)
    return unknown(`${unsettled.map(({ label }) => label).join('·')}을 공고에서 확인해 주세요`);
  const missing = parts.filter(({ min, cap }) => min !== 0 && cap == null);
  if (missing.length)
    return unknown(`${missing.map(({ label }) => label).join('·')} 한도를 저장하지 않았어요`);
  return eligible(
    parts
      .map(({ label, min }) => (min === 0 ? `${label} 없음` : `${label} 최저 ${formatKrw(min!)}`))
      .join(' · '),
  );
}

function assessHomeless({ homelessRequired }: HousingFacts, profile: HouseholdProfile) {
  if (homelessRequired === false) return null;
  if (homelessRequired === null) return unknown('무주택 요건을 공고에서 확인해 주세요');
  const household = profile.housing_conditions?.householdHomeOwnership;
  if (household === HomeOwnership.NOT_OWNED) return eligible('세대원 모두 무주택');
  const owned =
    household === HomeOwnership.OWNED ||
    profile.applicant_home_ownership === HomeOwnership.OWNED ||
    (profile.marriage_status === MarriageStatus.MARRIED &&
      profile.partner_home_ownership === HomeOwnership.OWNED);
  return owned
    ? ineligible('무주택 세대만 신청할 수 있어요')
    : unknown('세대원 모두 무주택인지 확인해 주세요');
}

/** 수급자·차상위·지원대상 한부모는 소득·자산 검증을 면제하는 공고가 있다. */
function mayBeExempt({ housing_conditions: conditions }: HouseholdProfile) {
  return Boolean(
    conditions?.benefitRecipient ||
    conditions?.nearPovertyEligible ||
    conditions?.supportedSingleParent,
  );
}

/** 수급자·차상위에게만 해당하는 면제 항목. 다른 가구의 구간이 아니라 mayBeExempt로 다룬다. */
const isWelfareExemption = (label: string) => /수급|차상위/.test(label);

function householdIncome(profile: HouseholdProfile) {
  const { applicant_monthly_income_krw: applicant, partner_monthly_income_krw: partner } = profile;
  return (
    profile.housing_conditions?.assessedHouseholdIncomeKrw ??
    (applicant !== null && partner !== null ? applicant + partner : null)
  );
}

function assessIncome({ income: listed }: HousingFacts, profile: HouseholdProfile) {
  const tiers = listed.filter(
    (tier) => tier.monthlyLimitKrwByHouseholdSize || !isWelfareExemption(tier.label),
  );
  const income = householdIncome(profile);
  const size = profile.household_size;
  if (!tiers.length) return unknown('소득 기준을 공고에서 확인해 주세요');
  if (income === null) return unknown('세대 소득을 저장하지 않았어요');
  if (size === null) return unknown('가구원 수를 저장하지 않았어요');

  const dualIncome = profile.housing_conditions?.dualIncome;
  const isDualTier = (label: string) => /맞벌이|배우자.*소득|모두 소득/.test(label);
  const applied = tiers
    .filter(({ label }) => dualIncome !== false || !isDualTier(label))
    .map(({ label, monthlyLimitKrwByHouseholdSize: limits }) => ({
      label,
      limit: limits?.[size],
      pregnantLimit: limits?.[size + 1],
    }));
  const known = applied.filter((tier) => tier.limit !== undefined) as {
    label: string;
    limit: number;
    pregnantLimit?: number;
  }[];
  if (!known.length) return unknown(`${size}인 가구의 소득 기준을 공고에서 확인해 주세요`);

  // 자녀·맞벌이처럼 해당 여부를 모르는 구간은 혼자서 적합의 근거가 되지 않는다.
  const certain = known.filter(
    ({ label }) =>
      (dualIncome && isDualTier(label)) || !/자녀|출생|출산|태아|맞벌이|배우자|한부모/.test(label),
  );
  const allKnown = known.length === applied.length;
  const met =
    certain.find(({ limit }) => income <= limit) ??
    (allKnown && known.every(({ limit }) => income <= limit) ? known[0] : undefined);
  const describe = (limit: number) => `${size}인 기준 월 ${formatKrw(limit)} 이하`;
  if (met) return eligible(describe(met.limit));

  const highest = Math.max(...known.map(({ limit }) => limit));
  if (!allKnown || income <= highest)
    return unknown(`적용되는 소득 구간을 확인해 주세요 (최대 월 ${formatKrw(highest)})`);
  if (mayBeExempt(profile)) return unknown('소득 검증을 면제받는지 공고에서 확인해 주세요');
  // 태아를 가구원으로 세면 한도가 올라간다.
  if (
    profile.housing_conditions?.pregnant &&
    known.some(({ pregnantLimit }) => pregnantLimit === undefined || income <= pregnantLimit)
  )
    return unknown('태아를 포함한 가구원 수로 확인해 주세요');
  return ineligible(`${describe(highest)}만 신청할 수 있어요`);
}

function assessAssets({ assets: listed }: HousingFacts, profile: HouseholdProfile) {
  const tiers = listed.filter(
    ({ label, totalAssetsKrw, carKrw }) =>
      totalAssetsKrw !== null || carKrw !== null || !isWelfareExemption(label),
  );
  const conditions = profile.housing_conditions;
  if (!tiers.length) return unknown('자산 기준을 공고에서 확인해 주세요');
  const total = conditions?.totalAssetsKrw ?? null;
  const car = conditions?.hasVehicle === false ? 0 : (conditions?.vehicleValueKrw ?? null);
  const compared = tiers.map(({ totalAssetsKrw, carKrw }) => {
    const pairs = [
      [total, totalAssetsKrw],
      [car, carKrw],
    ];
    return {
      over: pairs.some(([value, limit]) => value !== null && limit !== null && value > limit),
      within: pairs.every(([value, limit]) => value !== null && limit !== null && value <= limit),
    };
  });
  const highest = Math.max(...tiers.map(({ totalAssetsKrw }) => totalAssetsKrw ?? 0));
  const highestCar = Math.max(...tiers.map(({ carKrw }) => carKrw ?? 0));
  const limits = [
    highest && `총자산 최대 ${formatKrw(highest)}`,
    highestCar && `자동차 최대 ${formatKrw(highestCar)}`,
  ]
    .filter(Boolean)
    .join(' · ');
  if (compared.every(({ within }) => within)) return eligible(limits);
  if (compared.every(({ over }) => over))
    return mayBeExempt(profile)
      ? unknown('자산 검증을 면제받는지 공고에서 확인해 주세요')
      : ineligible(`자산 기준을 넘어요 (${limits})`);
  if (!limits) return unknown('자산 기준을 공고에서 확인해 주세요');
  if (total === null) return unknown(`총자산을 저장하지 않았어요 (${limits})`);
  if (car === null) return unknown(`자동차가액을 저장하지 않았어요 (${limits})`);
  return unknown(`적용되는 자산 구간을 확인해 주세요 (${limits})`);
}

/** 태어난 해만 알아서 만 나이는 1년 범위다. 범위가 경계에 걸치면 null */
function inAgeRange(birthYear: number | undefined, { min, max }: Range, asOf: string) {
  if (birthYear === undefined) return null;
  const oldest = Number(asOf.slice(0, 4)) - birthYear;
  const youngest = oldest - 1;
  if ((min !== null && oldest < min) || (max !== null && youngest > max)) return false;
  return (min === null || youngest >= min) && (max === null || oldest <= max) ? true : null;
}

function birthYears(profile: HouseholdProfile) {
  const conditions = profile.housing_conditions;
  return [
    conditions?.applicantBirthYear ?? undefined,
    ...(hasPartner(profile) ? [conditions?.partnerBirthYear ?? undefined] : []),
  ];
}

/** 본인이나 배우자 중 한 명이라도 나이 안이면 true, 모두 밖이면 false */
function coupleInAgeRange(profile: HouseholdProfile, range: Range, asOf: string) {
  const inside = birthYears(profile).map((year) => inAgeRange(year, range, asOf));
  if (inside.includes(true)) return true;
  return inside.includes(null) ? null : false;
}

function assessAge({ ageRange }: HousingFacts, profile: HouseholdProfile, asOf: string) {
  if (!ageRange) return null;
  const { min, max } = ageRange;
  if (min === null && max === null) return unknown('나이 요건을 공고에서 확인해 주세요');
  const range = [min !== null && `만 ${min}세 이상`, max !== null && `만 ${max}세 이하`]
    .filter(Boolean)
    .join(' ');
  const inside = coupleInAgeRange(profile, ageRange, asOf);
  if (inside === null)
    return unknown(
      birthYears(profile).includes(undefined)
        ? `태어난 해를 모두 저장하지 않았어요 (${range})`
        : `생일에 따라 달라져요 (${range})`,
    );
  return inside ? eligible(range) : ineligible(`${range}만 신청할 수 있어요`);
}

/** 혼인신고일부터 maxYears년이 지나지 않았는지. 날짜를 모르면 null */
function marriedWithin(profile: HouseholdProfile, maxYears: number, asOf: string) {
  const registered = profile.marriage_registered_on;
  return registered ? asOf <= addYears(registered, maxYears) : null;
}

function assessMarriage(facts: HousingFacts, profile: HouseholdProfile, asOf: string) {
  const { marriage, targetGroups } = facts;
  if (!marriage) return null;
  const status = profile.marriage_status;
  if (status === null) return unknown('혼인 상태를 저장하지 않았어요');
  if (marriage.unmarriedRequired) {
    if (status === MarriageStatus.MARRIED) return ineligible('미혼만 신청할 수 있어요');
    return status === MarriageStatus.PROSPECTIVE
      ? unknown('미혼 요건이 있어 신청·입주 시점의 혼인 상태를 확인해 주세요')
      : eligible('미혼 요건');
  }
  if (status === MarriageStatus.PROSPECTIVE)
    return marriage.includesEngaged
      ? eligible('예비신혼부부도 신청할 수 있어요')
      : unknown('예비부부가 신청할 수 있는지 공고에서 확인해 주세요');
  const { maxYears } = marriage;
  if (status !== MarriageStatus.MARRIED || maxYears === null)
    return unknown('혼인 요건을 공고에서 확인해 주세요');
  const within = marriedWithin(profile, maxYears, asOf);
  if (within === null) return unknown('혼인신고일을 저장하지 않았어요');
  if (within) return eligible(`혼인 ${maxYears}년 이내`);
  const newlywedsOnly =
    targetGroups.length > 0 && targetGroups.every((target) => newlywedTargets.includes(target));
  return newlywedsOnly
    ? ineligible(`혼인 ${maxYears}년 이내만 신청할 수 있어요`)
    : unknown(`혼인 ${maxYears}년이 지났어요. 다른 대상에 해당하는지 확인해 주세요`);
}

/** 공고의 나이 요건으로 판정한다. 공고에 없으면 흔한 기준 밖이어도 null */
function inTargetAge(
  { ageRange }: HousingFacts,
  usual: Range,
  profile: HouseholdProfile,
  asOf: string,
) {
  if (ageRange && (ageRange.min !== null || ageRange.max !== null))
    return coupleInAgeRange(profile, ageRange, asOf);
  return coupleInAgeRange(profile, usual, asOf) || null;
}

/** 대상 계층에 해당하면 true, 아니면 false, 조건이 비었거나 경계면 null */
function inTarget(
  target: HousingTarget,
  facts: HousingFacts,
  profile: HouseholdProfile,
  asOf: string,
): boolean | null {
  const { marriage } = facts;
  const status = profile.marriage_status;
  const conditions = profile.housing_conditions;
  switch (target) {
    case HousingTarget.GENERAL:
      return true;
    case HousingTarget.NEWLYWED:
      if (status === MarriageStatus.MARRIED)
        return marriage?.maxYears == null
          ? marriedWithin(profile, NEWLYWED_YEARS, asOf) || null
          : marriedWithin(profile, marriage.maxYears, asOf);
      if (status === MarriageStatus.PROSPECTIVE) return marriage?.includesEngaged ?? null;
      return status === null ? null : false;
    case HousingTarget.ENGAGED:
      return status === null ? null : status === MarriageStatus.PROSPECTIVE;
    case HousingTarget.NEWBORN:
      return hasNewborn(profile, asOf);
    case HousingTarget.SINGLE_PARENT:
      return conditions?.singleParent ?? null;
    case HousingTarget.MULTI_CHILD: {
      if (!conditions?.children) return null;
      const minors = conditions.children.filter(
        ({ bornOn }) => !bornOn || bornOn > addYears(asOf, -19),
      );
      const count = minors.length + (conditions.pregnant ? 1 : 0);
      return count === 2 ? null : count > 2;
    }
    case HousingTarget.SENIOR:
      return inTargetAge(facts, SENIOR, profile, asOf);
    case HousingTarget.YOUTH: {
      const inside = inTargetAge(facts, YOUTH, profile, asOf);
      // 청년 유형은 미혼만 받는 공고가 많다.
      return inside && status !== MarriageStatus.OTHER ? null : inside;
    }
    case HousingTarget.LOW_INCOME:
      if (conditions?.benefitRecipient || conditions?.nearPovertyEligible) return true;
      return conditions?.benefitRecipient === false && conditions.nearPovertyEligible === false
        ? false
        : null;
    default:
      return null;
  }
}

function hasNewborn({ housing_conditions: conditions }: HouseholdProfile, asOf: string) {
  if (conditions?.pregnant) return true;
  const since = addYears(asOf, -2);
  const children = conditions?.children?.map(({ bornOn, adoptedOn }) => {
    if (bornOn && bornOn >= since) return true;
    const undecided = !bornOn || adoptedOn || (bornOn.length === 7 && bornOn === since.slice(0, 7));
    return undecided ? null : false;
  });
  if (children?.includes(true)) return true;
  return !children || children.includes(null) || conditions?.pregnant == null ? null : false;
}

/** 저장한 조건으로 판별할 수 없는 계층 */
const undecidableTargets: HousingTarget[] = [
  HousingTarget.STUDENT,
  HousingTarget.DISABLED,
  HousingTarget.CARE_LEAVER,
  HousingTarget.OTHER,
];

function assessTarget(facts: HousingFacts, profile: HouseholdProfile, asOf: string) {
  const { targetGroups } = facts;
  const names = targetGroups.join('·');
  const matched = targetGroups.filter((target) => inTarget(target, facts, profile, asOf));
  if (matched.length) return eligible(`${matched.join('·')} 대상`);
  const decidable = targetGroups.filter((target) => !undecidableTargets.includes(target));
  if (
    !decidable.length ||
    targetGroups.includes(HousingTarget.OTHER) ||
    decidable.some((target) => inTarget(target, facts, profile, asOf) === null)
  )
    return unknown(
      names ? `${names} 중 해당하는지 확인해 주세요` : '신청 대상을 공고에서 확인해 주세요',
    );
  return ineligible(`${names}만 신청할 수 있어요`);
}

function assessSubscription({ subscriptionAccount }: HousingFacts, profile: HouseholdProfile) {
  const { required, minPayments } = subscriptionAccount;
  if (required === false) return null;
  if (required === null) return unknown('청약통장 요건을 공고에서 확인해 주세요');
  const conditions = profile.housing_conditions;
  if (conditions?.hasHousingSubscription === false)
    return ineligible('청약통장이 있어야 신청할 수 있어요');
  if (!conditions?.hasHousingSubscription) return unknown('청약통장 가입 여부를 확인해 주세요');
  if (minPayments === null) return unknown('필요한 납입 횟수를 공고에서 확인해 주세요');
  const payments = conditions.subscriptionPayments ?? (minPayments === 0 ? 0 : null);
  if (payments === null) return unknown(`납입 횟수를 저장하지 않았어요 (${minPayments}회 이상)`);
  return payments >= minPayments
    ? eligible(minPayments ? `${minPayments}회 이상 납입` : '청약통장 가입')
    : ineligible(`${minPayments}회 이상 납입해야 신청할 수 있어요`);
}
