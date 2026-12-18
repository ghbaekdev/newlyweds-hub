import assert from 'node:assert/strict';
import test from 'node:test';

import { inviteRegions } from './inviteRegions.ts';

test('provinces come busiest first with short names', () => {
  const { regions, more } = inviteRegions([
    ['경기도|수원시', '경기도|용인시'],
    ['서울특별시|성동구'],
    ['서울특별시|은평구', '충청북도|청주시'],
    ['없는도|어딘가'],
  ]);
  assert.deepEqual(regions, [
    { value: '서울특별시', label: '서울', count: 2 },
    { value: '경기도', label: '경기', count: 1 },
    { value: '충청북도', label: '충북', count: 1 },
  ]);
  assert.equal(more, false);
});

test('only six provinces are offered and the rest are flagged', () => {
  const provinces = [
    '서울특별시',
    '경기도',
    '인천광역시',
    '부산광역시',
    '대구광역시',
    '대전광역시',
    '울산광역시',
  ];
  const { regions, more } = inviteRegions(provinces.map((province) => [province]));
  assert.equal(regions.length, 6);
  assert.equal(more, true);
});
