import assert from 'node:assert/strict';
import test from 'node:test';

import regions from '../../../data/regions.json' with { type: 'json' };
import {
  changedConditionFields,
  conditionSteps,
  mergeConditionProfile,
  readConditionStep,
  rebaseConditionDraft,
  skipConditionStep,
} from './conditionDraft.ts';

test('validates only the submitted question and preserves an explicit zero budget', () => {
  const form = new FormData();
  form.set('household_size', 'invalid');
  form.set('housing_conditions', '{"depositCapKrw":0,"totalAssetsKrw":-1}');
  const result = readConditionStep(1, form, regions);
  assert.deepEqual(result, { error: null, patch: { housing_conditions: { depositCapKrw: 0 } } });
});

test('removes only answers dependent on a changed marriage status', () => {
  const result = mergeConditionProfile(
    {
      marriage_status: 'married',
      partner_monthly_income_krw: 100,
      marriage_registered_on: '2025-01-01',
      household_size: 2,
    },
    { marriage_status: 'other' },
  );
  assert.equal(result.profile.partner_monthly_income_krw, null);
  assert.equal(result.profile.marriage_registered_on, null);
  assert.equal(result.profile.household_size, 2);
  assert.equal(result.excluded.length, 2);
  assert.ok(!conditionSteps(result.profile).includes(7));
});

test('item edits preserve unrelated draft answers and remove obsolete answers', () => {
  const draft = {
    partner_monthly_income_krw: 100,
    housing_conditions: { depositCapKrw: 10, monthlyRentCapKrw: 3 },
  };
  const change = { marriage_status: 'other', housing_conditions: { depositCapKrw: 20 } };
  assert.deepEqual(
    rebaseConditionDraft(draft, change, mergeConditionProfile(null, change).profile),
    { housing_conditions: { monthlyRentCapKrw: 3 } },
  );
});

test('a skipped question restores the applied income without losing a draft budget', () => {
  const applied = { applicant_monthly_income_krw: 2000000 };
  const draft = {
    applicant_monthly_income_krw: 3000000,
    housing_conditions: { monthlyRentCapKrw: 0 },
  };
  const result = mergeConditionProfile(applied, skipConditionStep(draft, 6)).profile;
  assert.equal(result.applicant_monthly_income_krw, 2000000);
  assert.equal(result.housing_conditions.monthlyRentCapKrw, 0);
});

test('an explicit unknown answer and deleting an answer produce distinct profiles', () => {
  const applied = { housing_conditions: { hasVehicle: true, vehicleValueKrw: 0 } };
  const unknown = mergeConditionProfile(applied, { housing_conditions: { hasVehicle: null } });
  assert.deepEqual(unknown.profile.housing_conditions, { hasVehicle: null });
  assert.deepEqual(unknown.excluded, ['자동차가액']);
  const cleared = mergeConditionProfile(applied, { clearHousing: ['hasVehicle'] });
  assert.equal(Object.hasOwn(cleared.profile.housing_conditions, 'hasVehicle'), false);
});

test('moving to a different province clears the previous district when the new district is blank', () => {
  const base = {
    applicant_residence_province: '서울특별시',
    applicant_residence_district: '강서구',
  };
  const candidate = { applicant_residence_province: '경기도', applicant_residence_district: null };
  assert.deepEqual(changedConditionFields(candidate, base), candidate);
});
