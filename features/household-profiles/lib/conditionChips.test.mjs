import assert from 'node:assert/strict';
import test from 'node:test';

import { conditionChips } from './conditionChips.ts';

const profile = (patch) => ({ desired_regions: [], marriage_status: null, ...patch });

test('regions, marriage, children and ownership become chips in that order', () => {
  assert.deepEqual(
    conditionChips(
      profile({
        desired_regions: ['서울특별시|강서구'],
        marriage_status: 'married',
        housing_conditions: { children: [], householdHomeOwnership: 'not_owned' },
      }),
    ),
    ['서울특별시 강서구', '기혼', '자녀 없음', '무주택'],
  );
});

test('more than two regions are folded into a count', () => {
  assert.deepEqual(
    conditionChips(
      profile({
        desired_regions: ['서울특별시|강서구', '경기도|수원시', '인천광역시|서구', '경기도|하남시'],
      }),
    ),
    ['서울특별시 강서구', '경기도 수원시', '외 2곳'],
  );
});

test('unanswered and unknown answers are left out', () => {
  assert.deepEqual(
    conditionChips(
      profile({
        marriage_status: 'prospective',
        housing_conditions: { children: [{ bornOn: null }], householdHomeOwnership: 'unknown' },
      }),
    ),
    ['예비부부', '자녀 1명'],
  );
});
