import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import { EmploymentStatusLabel } from '../../../entities/household-profiles/model/types.ts';
import { formatKrw } from '../../../entities/housing-notices/lib/formatHousingFacts.ts';
import { type ConditionPatch, conditionQuestions } from './conditionDraft.ts';

const labels = {
  desired_regions: '희망 지역',
  marriage_status: '상황',
  marriage_registered_on: '혼인신고일',
  household_size: '가구원 수',
  applicantBirthYear: '본인 출생 연도',
  partnerBirthYear: '배우자 출생 연도',
  children: '자녀',
  pregnant: '임신 중',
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
  lowIncomeEligible: '수급자·차상위계층',
  hasHousingSubscription: '청약통장 가입',
  subscriptionPayments: '청약통장 납입 횟수',
  currentHousing: '지금 사는 집',
  employmentStatus: '하는 일',
  smeEmployee: '중소기업 재직',
} as const;

const choices: Record<string, Record<string, string>> = {
  householdHomeOwnership: {
    owned: '소유자 있음',
    not_owned: '모두 무주택',
    unknown: '잘 모르겠어요',
  },
  marriage_status: { married: '혼인신고 함', prospective: '예비부부', other: '미혼' },
  currentHousing: {
    monthly_rent: '월세',
    jeonse: '전세',
    parents: '부모님 집',
    other: '그 외',
  },
  employmentStatus: EmploymentStatusLabel,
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
          ? value.map(({ bornOn }) => (bornOn ? `${bornOn} 출생` : '출생 연월 모름')).join(', ') ||
            '없음'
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
  if (typeof value === 'boolean') return value ? '예' : '아니요';
  if (typeof value === 'number') {
    if (key.endsWith('BirthYear')) return `${value}년`;
    if (key.endsWith('Krw')) return formatKrw(value);
    return `${value.toLocaleString('ko-KR')}${key === 'household_size' ? '명' : '회'}`;
  }
  return key.endsWith('_since') ? value.slice(0, 7) : (choices[key]?.[value] ?? value);
}

/**
 * 한 질문의 답을 목록 한 줄로 줄인다. 답이 하나면 값만, 여럿이면 "이름 값"을 잇는다.
 * 입력한 답이 없으면 null이다.
 */
export function conditionLine(profile: ConditionPatch | HouseholdProfile | null, step: number) {
  const answers = conditionSummary(profile, step).filter(
    ({ value }) => value !== unenteredCondition,
  );
  if (!answers.length) return null;
  if (answers.length === 1) return answers[0].value;
  return answers.map(({ label, value }) => `${label} ${value}`).join(' · ');
}
