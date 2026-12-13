import assert from 'node:assert/strict';
import test from 'node:test';

import {
  asOf,
  married,
  singleOlder,
  singleYouth,
} from '../../household-profiles/lib/testProfiles.fixture.mjs';
import { evaluateBenefit } from './evaluateBenefit.ts';
import { inferLocalYouth } from './youthEligibilityNotes.ts';

const today = '2026-11-28';
const health = { service_id: '404000000111', source_hash: '1f32e46f06957b6b' };
const rent = { service_id: '161300000103', source_hash: 'b2728e9cbc5a67ef' };
const profile = {
  marriage_status: 'married',
  marriage_registered_on: '2026-06-01',
  applicant_residence_province: '경기도',
  applicant_residence_district: '구리시',
  partner_residence_province: '경기도',
  partner_residence_district: '하남시',
  housing_conditions: {
    householdHomeOwnership: 'not_owned',
    assessedHouseholdIncomeKrw: 20_000_000,
  },
};
const current = { mode: 'current', profile };
const rentAnswers = {
  annualIncome: 75_000_000,
  deposit: 300_000_000,
  contract: 'rental',
  eligibleTenant: true,
  validGuarantee: true,
  previouslySupportedGuarantee: false,
  recentPayment: false,
  duplicateConfirmed: true,
  applicantOwnsRight: false,
  partnerOwnsRight: false,
};
const healthAnswers = { pregnancyPlan: true, alreadyScreened: false, beforeFirstBirth: false };

test('a spouse address can support Hanam screening and an unknown second address is not a failure', () => {
  assert.equal(evaluateBenefit(health, current, today, healthAnswers).status, 'met');
  assert.equal(
    evaluateBenefit(
      health,
      {
        mode: 'current',
        profile: { ...profile, partner_residence_province: null },
      },
      today,
      healthAnswers,
    ).status,
    'check',
  );
  assert.equal(
    evaluateBenefit(
      health,
      {
        mode: 'current',
        profile: { ...profile, partner_residence_district: '구리시' },
      },
      today,
      healthAnswers,
    ).status,
    'unmet',
  );
});

test('selecting a move destination never satisfies registered residency', () => {
  assert.equal(
    evaluateBenefit(
      health,
      {
        mode: 'move',
        region: '경기도|하남시',
        profile,
      },
      today,
      healthAnswers,
    ).status,
    'check',
  );
});

test('benefit-specific annual income is inclusive and monthly profile income cannot fill it', () => {
  const met = evaluateBenefit(rent, current, today, rentAnswers);
  assert.equal(met.status, 'met');
  assert.equal(met.routes.find(({ status }) => status === 'met').label, '신혼부부');
  assert.equal(
    evaluateBenefit(rent, current, today, { ...rentAnswers, annualIncome: 75_000_001 }).status,
    'unmet',
  );
  assert.equal(
    evaluateBenefit(rent, current, today, { ...rentAnswers, annualIncome: undefined }).status,
    'check',
  );
});

test('unreviewed, changed, and expired rules never return a personalized result', () => {
  assert.equal(evaluateBenefit({ service_id: 'other' }, current, today).status, 'candidate');
  assert.equal(
    evaluateBenefit({ ...health, source_hash: 'changed' }, current, today, healthAnswers).status,
    'check',
  );
  assert.equal(evaluateBenefit(health, current, '2027-02-01', healthAnswers).status, 'check');
});

test('household criteria can pass while the public contract details remain unknown', () => {
  const notice = { mode: 'notice', region: '경기도|구리시', property: { kind: 'rental' } };
  const result = evaluateBenefit(rent, { ...notice, profile }, today, rentAnswers);
  assert.equal(result.householdStatus, 'met');
  assert.equal(result.propertyStatus, 'check');
  assert.equal(result.status, 'check');
  assert.equal(
    evaluateBenefit(
      rent,
      {
        ...notice,
        profile,
        property: { kind: 'registered_rental', depositKrw: 1 },
      },
      today,
      rentAnswers,
    ).propertyStatus,
    'unmet',
  );
  assert.equal(
    evaluateBenefit(
      rent,
      {
        ...notice,
        profile,
        referenceOnly: true,
      },
      today,
      rentAnswers,
    ).status,
    'candidate',
  );
});

test('the guarantee household check follows the home ownership of the whole household', () => {
  const notice = { mode: 'notice', region: '경기도|구리시', property: { kind: 'rental' } };
  const household = (householdHomeOwnership) =>
    evaluateBenefit(
      rent,
      { ...notice, profile: { ...profile, housing_conditions: { householdHomeOwnership } } },
      today,
      rentAnswers,
    ).householdStatus;
  assert.equal(household('not_owned'), 'met');
  assert.equal(household('owned'), 'unmet');
  assert.equal(household('unknown'), 'check');
  assert.equal(household(undefined), 'check');
});

test('a known cutoff is separate from eligibility and unknown overlap remains a reason', () => {
  const result = evaluateBenefit({ ...rent, apply_end: '2026-11-27' }, current, today, {
    ...rentAnswers,
    duplicateConfirmed: undefined,
  });
  assert.equal(result.application, '접수 종료');
  assert.equal(result.status, 'check');
  assert.ok(result.reasons.some((reason) => reason.includes('중복 수혜')));
});

test('a saved residence in the supply district cannot confirm the address of the chosen home', () => {
  const context = {
    mode: 'notice',
    region: '경기도|구리시',
    property: { kind: 'public_rental', depositKrw: 4_000_000 },
    profile,
  };
  assert.equal(evaluateBenefit(rent, context, today, rentAnswers).status, 'check');
  assert.equal(
    evaluateBenefit(rent, context, today, { ...rentAnswers, tenantAddressConfirmed: true }).status,
    'met',
  );
});

test('the same guarantee number is disqualifying nationwide, even after two years', () => {
  const seoul = {
    mode: 'current',
    profile: { ...profile, applicant_residence_province: '서울특별시' },
  };
  assert.equal(
    evaluateBenefit(rent, seoul, today, {
      ...rentAnswers,
      previouslySupportedGuarantee: true,
    }).status,
    'unmet',
  );
  assert.equal(
    evaluateBenefit(rent, seoul, today, {
      ...rentAnswers,
      previouslySupportedGuarantee: false,
      recentPayment: true,
    }).status,
    'met',
  );
});

const youthRent = {
  service_id: 'youth-rent',
  source_hash: 'x',
  relevance: null,
  youth_relevance: 'core',
  age_min: 19,
  age_max: 34,
  homeless_required: true,
  eligibility: {
    youth: {
      independent_required: true,
      parent_income_max_median_pct: 100,
      employment: null,
      sme_required: null,
    },
  },
};

test('youth notes compare saved answers without rejecting', () => {
  const atParents = {
    ...singleYouth,
    housing_conditions: { ...singleYouth.housing_conditions, currentHousing: 'parents' },
  };
  const result = evaluateBenefit(youthRent, { mode: 'current', profile: atParents }, asOf);
  assert.equal(result.status, 'candidate');
  assert.ok(result.reasons.includes('부모님과 따로 살아야 신청할 수 있어요'));
  assert.ok(result.reasons.includes('원가구 소득 중위 100% 이하인지 확인해 주세요'));
  const older = evaluateBenefit(youthRent, { mode: 'current', profile: singleOlder }, asOf);
  assert.equal(older.status, 'candidate');
  assert.ok(older.reasons.includes('저장한 출생 연도로는 나이 기준(만 19~34세)을 벗어나요'));
});

test('newlywed rows get no youth notes', () => {
  const result = evaluateBenefit(
    { ...youthRent, relevance: 'core', youth_relevance: null },
    { mode: 'current', profile: married },
    asOf,
  );
  assert.deepEqual(result.reasons, ['개인 자격 기준은 공식 안내에서 확인해 주세요.']);
});

test('local youth is inferred only when the age is clear', () => {
  assert.equal(inferLocalYouth(singleYouth, asOf), true);
  assert.equal(inferLocalYouth(singleOlder, asOf), false);
  assert.equal(
    inferLocalYouth({ housing_conditions: { applicantBirthYear: 1991 } }, asOf),
    undefined,
  );
  const singleProfile = {
    ...profile,
    marriage_status: 'other',
    housing_conditions: { ...profile.housing_conditions, applicantBirthYear: 1997 },
  };
  const result = evaluateBenefit(
    rent,
    { mode: 'current', profile: singleProfile },
    today,
    rentAnswers,
  );
  assert.deepEqual(result.inferred, ['localYouth']);
  const answered = evaluateBenefit(rent, { mode: 'current', profile: singleProfile }, today, {
    ...rentAnswers,
    localYouth: true,
  });
  assert.equal(answered.inferred, undefined);
});

test('local youth is not inferred for married or prospective users', () => {
  for (const marriage_status of ['married', 'prospective']) {
    const base = { ...profile, marriage_status };
    const withBirth = {
      ...base,
      housing_conditions: { ...base.housing_conditions, applicantBirthYear: 1997 },
    };
    const result = evaluateBenefit(
      rent,
      { mode: 'current', profile: withBirth },
      today,
      rentAnswers,
    );
    const before = evaluateBenefit(rent, { mode: 'current', profile: base }, today, rentAnswers);
    assert.equal(result.inferred, undefined);
    assert.equal(result.status, before.status);
    assert.deepEqual(result.questions, before.questions);
  }
});
