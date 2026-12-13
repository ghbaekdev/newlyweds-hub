import assert from 'node:assert/strict';
import test from 'node:test';

import { toDesiredProvinces } from './desiredProvinces.ts';

test('saved district regions read as their province, once', () => {
  assert.deepEqual(
    toDesiredProvinces(['서울특별시|도봉구', '서울특별시|노원구', '경기도', '경기도|고양시']),
    ['서울특별시', '경기도'],
  );
  assert.deepEqual(toDesiredProvinces([]), []);
});
