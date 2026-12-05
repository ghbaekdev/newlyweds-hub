import assert from 'node:assert/strict';
import test from 'node:test';

import { housingSearchParams } from './housingSearchParams.ts';

test('keeps public filters and strips private fields from detail and return URLs', () => {
  const input = new URLSearchParams({
    q: '  서울  강서 ',
    region: '서울특별시|강서구',
    conditions: 'off',
    deposit: '0',
    monthlyRent: '1000',
    housing_conditions: 'private',
    next: '/my-page',
  });
  assert.deepEqual(Object.fromEntries(housingSearchParams(input)), {
    q: '서울 강서',
    region: '서울특별시|강서구',
    conditions: 'off',
  });
});
