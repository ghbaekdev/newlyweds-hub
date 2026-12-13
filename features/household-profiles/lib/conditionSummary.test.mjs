import assert from 'node:assert/strict';
import test from 'node:test';

import { conditionSummary } from './conditionSummary.ts';

const value = (step, key, profile) =>
  conditionSummary(profile, step).find((answer) => answer.key === key)?.value;

test('amounts are read in 억 and 만', () => {
  const profile = {
    housing_conditions: { totalAssetsKrw: 345_000_000, assessedHouseholdIncomeKrw: 0 },
  };
  assert.equal(value(6, 'totalAssetsKrw', profile), '3억 4,500만원');
  assert.equal(value(5, 'assessedHouseholdIncomeKrw', profile), '0원');
  assert.equal(value(6, 'vehicleValueKrw', profile), '미입력');
});

test('children distinguish none, an unknown birth month, and no answer', () => {
  const children = (value) => ({ housing_conditions: { children: value } });
  assert.equal(value(4, 'children', children([])), '없음');
  assert.equal(
    value(4, 'children', children([{ bornOn: '2024-02-29' }, { bornOn: null }])),
    '2024-02-29 출생, 출생 연월 모름',
  );
  assert.equal(value(4, 'children', null), '미입력');
});

test('labels each answer by its own question', () => {
  const values = (profile, step) => conditionSummary(profile, step).map(({ value }) => value);
  assert.deepEqual(values({ marriage_status: 'other' }, 1), ['미혼']);
  assert.deepEqual(values({ marriage_status: 'married' }, 1), ['혼인신고 함']);
});
