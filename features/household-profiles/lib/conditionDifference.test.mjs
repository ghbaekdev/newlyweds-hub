import assert from 'node:assert/strict';
import test from 'node:test';

import { conditionDifference } from './conditionDifference.ts';

const base = {
  desired_regions: ['서울특별시'],
  applicant_residence_province: '경기도',
  applicant_residence_district: '하남시',
  applicant_residence_since: null,
  partner_residence_province: null,
  partner_residence_district: null,
  partner_residence_since: null,
  marriage_status: 'married',
  marriage_registered_on: '2023-12-01',
  household_size: 2,
  housing_conditions: { applicantBirthYear: 1993, hasVehicle: false },
};

test('같은 조건이면 다른 답이 없다', () => {
  assert.deepEqual(conditionDifference(base, structuredClone(base)), {});
});

test('다른 답만 남기고 주택 조건은 항목별로 비교한다', () => {
  const next = {
    ...base,
    household_size: 3,
    housing_conditions: { applicantBirthYear: 1993, totalAssetsKrw: 100_000_000 },
  };
  const difference = conditionDifference(base, next);
  assert.deepEqual(Object.keys(difference), ['household_size', 'housing_conditions']);
  assert.equal(difference.household_size, 3);
  // 한쪽에만 있는 답도 다른 답이다.
  assert.deepEqual(Object.keys(difference.housing_conditions).sort(), [
    'hasVehicle',
    'totalAssetsKrw',
  ]);
});
