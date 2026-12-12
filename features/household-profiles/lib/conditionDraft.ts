import type {
  HouseholdProfile,
  HousingConditions,
} from '@/entities/household-profiles/model/types';

import {
  MarriageStatusChoice,
  parseHouseholdProfile,
  parseManwon,
} from './parseHouseholdProfile.ts';

type HousingKey = keyof HousingConditions;
type ProfileKey = Exclude<keyof HouseholdProfile, 'housing_conditions'>;
export type ConditionPatch = Partial<HouseholdProfile> & { clearHousing?: HousingKey[] };
export type ConditionDraft = { patch: ConditionPatch; nextStep: number };

export const conditionQuestions = [
  {
    title: '집을 어디에서 찾고 있나요?',
    label: '희망 지역',
    fields: ['desired_regions'],
    housing: [],
  },
  {
    title: '어느 정도의 임대료를 생각하고 있나요?',
    label: '임대 예산',
    fields: [],
    housing: ['depositCapKrw', 'monthlyRentCapKrw'],
  },
  {
    title: '현재 혼인 상태를 알려주세요',
    label: '혼인 상태',
    fields: ['marriage_status'],
    housing: [],
  },
  {
    title: '언제 혼인신고를 했나요?',
    label: '혼인신고일',
    fields: ['marriage_registered_on'],
    housing: [],
  },
  {
    title: '함께 거주할 가구원과 태어난 해를 알려주세요',
    label: '가구원 수·출생 연도',
    fields: ['household_size'],
    housing: ['applicantBirthYear', 'partnerBirthYear'],
  },
  {
    title: '자녀와 관련된 조건이 있나요?',
    label: '자녀·한부모 여부',
    fields: [],
    housing: ['children', 'singleParent', 'pregnant'],
  },
  {
    title: '본인의 주택 소유와 소득을 알려주세요',
    label: '본인 주택·소득',
    fields: ['applicant_home_ownership', 'applicant_monthly_income_krw'],
    housing: [],
  },
  {
    title: '배우자나 결혼 예정자의 조건도 알려주세요',
    label: '배우자 주택·소득',
    fields: ['partner_home_ownership', 'partner_monthly_income_krw'],
    housing: [],
  },
  {
    title: '세대의 주택·소득·자산을 확인할까요?',
    label: '세대 주택·소득·자산',
    fields: [],
    housing: [
      'householdHomeOwnership',
      'assessedHouseholdIncomeKrw',
      'dualIncome',
      'totalAssetsKrw',
      'hasVehicle',
      'vehicleValueKrw',
    ],
  },
  {
    title: '현재 어디에 거주하고 있나요?',
    label: '본인 거주지',
    fields: [
      'applicant_residence_province',
      'applicant_residence_district',
      'applicant_residence_since',
    ],
    housing: [],
  },
  {
    title: '배우자나 결혼 예정자는 어디에 거주하나요?',
    label: '배우자 거주지',
    fields: ['partner_residence_province', 'partner_residence_district', 'partner_residence_since'],
    housing: [],
  },
  {
    title: '추가로 해당되는 조건이 있나요?',
    label: '추가 조건',
    fields: [],
    housing: [
      'supportedSingleParent',
      'accessibleHousingEligible',
      'benefitRecipient',
      'nearPovertyEligible',
      'hasHousingSubscription',
      'subscriptionPayments',
    ],
  },
] as const satisfies readonly {
  title: string;
  label: string;
  fields: readonly ProfileKey[];
  housing: readonly HousingKey[];
}[];

export const budgetInputNames = {
  depositCapKrw: 'depositCapManwon',
  monthlyRentCapKrw: 'monthlyRentCapManwon',
} as const;

export const reviewStep = conditionQuestions.length;
export const conditionGroups = [
  { title: '희망 지역·예산', steps: [0, 1] },
  { title: '가구·혼인', steps: [2, 3, 4, 5] },
  { title: '주택·소득·자산', steps: [6, 7, 8] },
  { title: '거주지·추가 조건', steps: [9, 10, 11] },
] as const;

const emptyProfile = {
  desired_regions: [],
  applicant_monthly_income_krw: null,
  partner_monthly_income_krw: null,
  applicant_home_ownership: null,
  partner_home_ownership: null,
  applicant_residence_province: null,
  applicant_residence_district: null,
  applicant_residence_since: null,
  partner_residence_province: null,
  partner_residence_district: null,
  partner_residence_since: null,
  marriage_status: null,
  marriage_registered_on: null,
  household_size: null,
} satisfies HouseholdProfile;

export function overlayConditionPatch(
  base: ConditionPatch | null,
  patch: ConditionPatch,
): ConditionPatch {
  const { housing_conditions: current, clearHousing: cleared, ...currentFields } = base ?? {};
  const { housing_conditions: next, clearHousing: removed, ...nextFields } = patch;
  const housing = { ...current, ...next };
  const clearHousing = [
    ...new Set([
      ...(cleared ?? []).filter((key) => !Object.hasOwn(next ?? {}, key)),
      ...(removed ?? []),
    ]),
  ];
  for (const key of clearHousing) delete housing[key];
  return {
    ...currentFields,
    ...nextFields,
    ...(Object.keys(housing).length && { housing_conditions: housing }),
    ...(clearHousing.length && { clearHousing }),
  };
}

export function conditionSteps(profile: ConditionPatch | null) {
  const married = profile?.marriage_status === MarriageStatusChoice.MARRIED;
  const hasPartner = married || profile?.marriage_status === MarriageStatusChoice.PROSPECTIVE;
  return [...conditionQuestions.keys()]
    .filter((step) => {
      if (step === 3) return married;
      if (step === 7 || step === 10) return hasPartner;
      return true;
    })
    .concat(reviewStep);
}

export function mergeConditionProfile(base: ConditionPatch | null, patch: ConditionPatch) {
  const merged = overlayConditionPatch(base, patch);
  const profile: HouseholdProfile = {
    ...emptyProfile,
    ...merged,
    housing_conditions: merged.housing_conditions ?? null,
  };
  delete (profile as ConditionPatch).clearHousing;
  const excluded: string[] = [];

  if (Object.hasOwn(patch, 'marriage_status')) {
    const steps = conditionSteps(profile);
    for (const step of [3, 7, 10]) {
      if (steps.includes(step)) continue;
      const question = conditionQuestions[step];
      if (question.fields.some((key) => profile[key] != null)) excluded.push(question.label);
      Object.assign(profile, questionFields(emptyProfile, question.fields));
    }
  }

  const housing = profile.housing_conditions;
  function omitHousing(key: HousingKey, label: string) {
    if (!housing || !Object.hasOwn(housing, key)) return;
    excluded.push(label);
    delete housing[key];
  }

  if (housing) {
    const change = patch.housing_conditions;
    if (Object.hasOwn(patch, 'marriage_status') && !conditionSteps(profile).includes(7))
      omitHousing('partnerBirthYear', '배우자 출생 연도');
    if (change?.singleParent === false) omitHousing('supportedSingleParent', '지원대상 한부모가족');
    if (
      (Object.hasOwn(change ?? {}, 'hasVehicle') && change?.hasVehicle !== true) ||
      patch.clearHousing?.includes('hasVehicle')
    )
      omitHousing('vehicleValueKrw', '자동차가액');
    if (
      (Object.hasOwn(change ?? {}, 'hasHousingSubscription') &&
        change?.hasHousingSubscription !== true) ||
      patch.clearHousing?.includes('hasHousingSubscription')
    )
      omitHousing('subscriptionPayments', '청약통장 납입 횟수');
    for (const key of Object.keys(housing) as HousingKey[]) {
      if (housing[key] === undefined) delete housing[key];
    }
  }
  return { profile, excluded };
}

function questionFields(profile: HouseholdProfile, fields: readonly ProfileKey[]) {
  return Object.fromEntries(fields.map((key) => [key, profile[key]]));
}

function removeFields(
  draft: ConditionPatch,
  fields: readonly ProfileKey[],
  housing: readonly HousingKey[],
) {
  const { housing_conditions, clearHousing, ...rest } = draft;
  for (const key of fields) delete rest[key];
  const conditions = { ...housing_conditions };
  for (const key of housing) delete conditions[key];
  const cleared = clearHousing?.filter((key) => !housing.includes(key));
  return {
    ...rest,
    ...(Object.keys(conditions).length && { housing_conditions: conditions }),
    ...(cleared?.length && { clearHousing: cleared }),
  };
}

export function skipConditionStep(draft: ConditionPatch, step: number) {
  const question = conditionQuestions[step];
  return question ? removeFields(draft, question.fields, question.housing) : draft;
}

export function rebaseConditionDraft(
  draft: ConditionPatch,
  change: ConditionPatch,
  applied: HouseholdProfile,
) {
  const fields = Object.keys(change).filter(
    (key) => key !== 'housing_conditions' && key !== 'clearHousing',
  ) as ProfileKey[];
  const housing = [
    ...(Object.keys(change.housing_conditions ?? {}) as HousingKey[]),
    ...(change.clearHousing ?? []),
  ];
  if (Object.hasOwn(change, 'marriage_status')) {
    const steps = conditionSteps(applied);
    for (const step of [3, 7, 10]) {
      if (!steps.includes(step)) fields.push(...conditionQuestions[step].fields);
    }
    if (!steps.includes(7)) housing.push('partnerBirthYear');
  }
  if (change.housing_conditions?.singleParent === false) housing.push('supportedSingleParent');
  if (
    (Object.hasOwn(change.housing_conditions ?? {}, 'hasVehicle') &&
      change.housing_conditions?.hasVehicle !== true) ||
    change.clearHousing?.includes('hasVehicle')
  )
    housing.push('vehicleValueKrw');
  if (
    (Object.hasOwn(change.housing_conditions ?? {}, 'hasHousingSubscription') &&
      change.housing_conditions?.hasHousingSubscription !== true) ||
    change.clearHousing?.includes('hasHousingSubscription')
  )
    housing.push('subscriptionPayments');
  return removeFields(draft, fields, housing);
}

export function readConditionStep(
  step: number,
  form: FormData,
  regions: Record<string, readonly string[]>,
) {
  const question = conditionQuestions[step];
  const error = '입력한 조건을 다시 확인해 주세요.';
  if (!question) return { error };
  const scoped = new FormData();
  for (const key of question.fields) {
    for (const name of [key, key.replace(/_krw$/, '_manwon'), key.replace(/_since$/, '_month')]) {
      if (scoped.has(name)) continue;
      for (const value of form.getAll(name)) scoped.append(name, value);
    }
  }
  if (question.housing.length) {
    try {
      const raw = form.get('housing_conditions');
      if (typeof raw !== 'string' || raw.length > 6000) return { error };
      const housing = JSON.parse(raw);
      if (step === 1) {
        for (const [key, name] of Object.entries(budgetInputNames)) {
          const input = form.get(name);
          if (input === null) continue;
          const amount = parseManwon(input);
          if (amount === undefined) return { error: '임대 예산을 다시 확인해 주세요.' };
          if (amount === null) delete housing[key];
          else housing[key] = amount;
        }
      }
      if (housing.hasVehicle === false) delete housing.vehicleValueKrw;
      if (housing.hasHousingSubscription === false) delete housing.subscriptionPayments;
      scoped.set(
        'housing_conditions',
        JSON.stringify(
          Object.fromEntries(
            question.housing
              .filter((key) => Object.hasOwn(housing, key))
              .map((key) => [key, housing[key]]),
          ),
        ),
      );
    } catch {
      return { error };
    }
  }
  const parsed = parseHouseholdProfile(scoped, regions);
  if (parsed.error !== null) return { error: parsed.error };
  return {
    error: null,
    patch: {
      ...questionFields(parsed.data, question.fields),
      ...(question.housing.length && { housing_conditions: parsed.data.housing_conditions }),
    } as ConditionPatch,
  };
}

export function readConditionGroup(
  steps: readonly number[],
  form: FormData,
  regions: Record<string, readonly string[]>,
  base: ConditionPatch | null,
) {
  let patch: ConditionPatch = {};
  for (const step of steps) {
    if (!conditionSteps({ ...base, ...patch }).includes(step)) continue;
    const parsed = readConditionStep(step, form, regions);
    if (parsed.error != null) return { error: parsed.error };
    patch = overlayConditionPatch(patch, changedConditionFields(parsed.patch, base));
  }
  return { error: null, patch } as const;
}

export function changedConditionFields(
  candidate: ConditionPatch,
  base: ConditionPatch | null,
): ConditionPatch {
  const values = Object.entries(candidate).filter(
    ([key, value]) =>
      key !== 'housing_conditions' &&
      key !== 'clearHousing' &&
      value != null &&
      (!Array.isArray(value) || value.length > 0) &&
      JSON.stringify(value) !== JSON.stringify(base?.[key as ProfileKey]),
  );
  for (const prefix of ['applicant', 'partner'] as const) {
    const district = `${prefix}_residence_district` as const;
    if (
      values.some(([key]) => key === `${prefix}_residence_province`) &&
      candidate[district] === null
    ) {
      values.push([district, null]);
    }
  }
  const housing = Object.entries(candidate.housing_conditions ?? {}).filter(
    ([key, value]) =>
      JSON.stringify(value) !== JSON.stringify(base?.housing_conditions?.[key as HousingKey]),
  );
  return {
    ...Object.fromEntries(values),
    ...(housing.length && { housing_conditions: Object.fromEntries(housing) }),
  };
}
