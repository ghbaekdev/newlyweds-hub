import assert from 'node:assert/strict';
import test from 'node:test';

import { conditionSummary } from './conditionSummary.ts';

const value = (step, key, profile) =>
  conditionSummary(profile, step).find((answer) => answer.key === key)?.value;

test('amounts are read in 억 and 만', () => {
  const profile = { housing_conditions: { totalAssetsKrw: 345_000_000, depositCapKrw: 0 } };
  assert.equal(value(7, 'totalAssetsKrw', profile), '3억 4,500만원');
  assert.equal(value(1, 'depositCapKrw', profile), '0원');
  assert.equal(value(1, 'monthlyRentCapKrw', profile), '미입력');
});

test('children distinguish none, an unknown birth month, and no answer', () => {
  const children = (value) => ({ housing_conditions: { children: value } });
  assert.equal(value(5, 'children', children([])), '없음');
  assert.equal(
    value(5, 'children', children([{ bornOn: '2024-02-29' }, { bornOn: null }])),
    '2024-02-29 출생, 출생 연월 모름',
  );
  assert.equal(value(5, 'children', null), '미입력');
});
