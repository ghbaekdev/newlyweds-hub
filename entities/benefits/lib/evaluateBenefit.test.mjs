import assert from 'node:assert/strict';
import test from 'node:test';

import { evaluateBenefit } from './evaluateBenefit.ts';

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
