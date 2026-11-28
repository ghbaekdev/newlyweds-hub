import assert from 'node:assert/strict';
import test from 'node:test';

import { matchNoticeRegions } from './matchNoticeRegions.ts';

test('distinguishes exact, approximate and out-of-area supply regions', () => {
  const desired = ['서울특별시', '경기도|고양시', '경기도|파주시'];
  assert.deepEqual(
    matchNoticeRegions(desired, ['서울 강남구', '경기 고양시 덕양구', '경기 북부', '경기 수원시']),
    {
      matched: ['서울 강남구', '경기 고양시 덕양구'],
      approximate: ['경기 북부'],
    },
  );
});
