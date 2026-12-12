import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import { type ConditionPatch, conditionQuestions } from './conditionDraft';

const labels = {
  desired_regions: '희망 지역',
  depositCapKrw: '보증금 상한',
  monthlyRentCapKrw: '월세 상한',
  marriage_status: '혼인 상태',
  marriage_registered_on: '혼인신고일',
  household_size: '가구원 수',
  applicantBirthYear: '본인 출생 연도',
  partnerBirthYear: '배우자 출생 연도',
  children: '자녀',
  singleParent: '한부모 가구',
  pregnant: '태아 포함',
  applicant_home_ownership: '본인 주택 소유',
  applicant_monthly_income_krw: '본인 월평균소득',
  partner_home_ownership: '배우자 주택 소유',
  partner_monthly_income_krw: '배우자 월평균소득',
  householdHomeOwnership: '세대 주택 소유',
  assessedHouseholdIncomeKrw: '세대 월평균소득',
  dualIncome: '맞벌이',
  totalAssetsKrw: '세대 총자산',
  hasVehicle: '자동차 보유',
  vehicleValueKrw: '자동차가액',
  applicant_residence_province: '본인 거주 시·도',
  applicant_residence_district: '본인 거주 시·군·구',
  applicant_residence_since: '본인 거주 시작 연월',
  partner_residence_province: '배우자 거주 시·도',
  partner_residence_district: '배우자 거주 시·군·구',
  partner_residence_since: '배우자 거주 시작 연월',
  supportedSingleParent: '지원대상 한부모가족',
  accessibleHousingEligible: '주거약자용 주택 대상',
  benefitRecipient: '수급자',
  nearPovertyEligible: '차상위계층',
  hasHousingSubscription: '청약통장 가입',
  subscriptionPayments: '청약통장 납입 횟수',
} as const;

const choices: Record<string, string> = {
  owned: '소유',
  not_owned: '무주택',
  unknown: '잘 모르겠어요',
  married: '혼인신고 함',
  prospective: '예비부부',
  other: '그 외',
};

export const unenteredCondition = '미입력';

export function conditionSummary(profile: ConditionPatch | HouseholdProfile | null, step: number) {
  const question = conditionQuestions[step];
  if (!question) return [];
  const housing = profile?.housing_conditions;
  return [
    ...question.fields.map((key) => {
      const value = profile?.[key];
      return {
        key,
        label: labels[key],
        value: Array.isArray(value)
          ? value.map((region) => region.replace('|', ' ')).join(', ') || unenteredCondition
          : format(value, key),
      };
    }),
    ...question.housing.map((key) => {
      const value = housing?.[key];
      return {
        key,
        label: labels[key],
        value: Array.isArray(value)
          ? value
              .map(({ bornOn, adoptedOn }) =>
                [bornOn && `출생 ${bornOn}`, adoptedOn && `입양 ${adoptedOn}`]
                  .filter(Boolean)
                  .join(' · '),
              )
              .join(', ') || '해당 없음'
          : value === null &&
              key !== 'children' &&
              !key.endsWith('Krw') &&
              !key.endsWith('BirthYear') &&
              key !== 'subscriptionPayments'
            ? '잘 모르겠어요'
            : format(value, key),
      };
    }),
  ];
}

function format(value: string | number | boolean | null | undefined, key: string) {
  if (value == null) return unenteredCondition;
  if (typeof value === 'boolean') return value ? '예' : '해당 없음';
  if (typeof value === 'number') {
    if (key.endsWith('BirthYear')) return `${value}년`;
    const unit = key === 'household_size' ? '명' : key === 'subscriptionPayments' ? '회' : '원';
    return `${value.toLocaleString('ko-KR')}${unit}`;
  }
  return key.endsWith('_since') ? value.slice(0, 7) : (choices[value] ?? value);
}
