import assert from 'node:assert/strict';
import test from 'node:test';

import { formatHousingLocations } from './formatHousingLocations.ts';

test('summarizes distinct regions without exposing internal separators', () => {
  assert.deepEqual(
    formatHousingLocations([
      '서울특별시',
      '서울특별시|강동구',
      '서울특별시|강남구',
      '서울특별시 강남구',
      '',
    ]),
    {
      summary: '서울특별시 강동구 외 1곳',
      locations: ['서울특별시 강동구', '서울특별시 강남구'],
    },
  );
});

test('keeps a province when it has no more specific location', () => {
  assert.deepEqual(formatHousingLocations(['경기도', '서울특별시|강동구']), {
    summary: '경기도 외 1곳',
    locations: ['경기도', '서울특별시 강동구'],
  });
  assert.deepEqual(formatHousingLocations([]), { summary: '', locations: [] });
});
