import assert from 'node:assert/strict';
import test from 'node:test';

import { compareSavedHousing } from './compareSavedHousing.ts';

test('only a different verified version with the same recruitment and scope produces changes', () => {
  const before = {
    recruitment: 'rent-123',
    version: 'one',
    values: [{ scope: 'all:online', label: '접수 마감', value: '2026-12-10 17:00' }],
  };
  const after = {
    ...before,
    version: 'two',
    values: [{ scope: 'all:online', label: '접수 마감', value: '2026-12-10 16:00' }],
  };
  assert.deepEqual(compareSavedHousing(before, after), [
    { label: '접수 마감', before: '2026-12-10 17:00', after: '2026-12-10 16:00' },
  ]);
  assert.deepEqual(compareSavedHousing(before, { ...after, version: 'one' }), []);
  assert.deepEqual(compareSavedHousing(before, { ...after, recruitment: 'rent-999' }), []);
  assert.deepEqual(
    compareSavedHousing(before, {
      ...after,
      values: [{ ...after.values[0], scope: 'all:in-person' }],
    }),
    [],
  );
  assert.deepEqual(
    compareSavedHousing(before, { ...after, values: [...after.values, ...after.values] }),
    [],
  );
});

test('LH Gyeonggi North third recruitment correction keeps the online and mobile deadline', () => {
  // Each official PDF, page 6:
  // https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69481261#page=6
  // https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69550896#page=6
  const recruitment = 'lh-2015122300021072';
  const values = [
    {
      scope: '공고 전체 · LH청약플러스 인터넷·모바일 접수',
      label: '접수 마감',
      value: '2026-12-03 16:00',
    },
  ];
  const original = {
    recruitment,
    version: 'c23d9817403b8f8fcbf08345274f813c33578512989857b72df0599be837ebdc',
    values,
  };
  const corrected = {
    recruitment,
    version: 'e74cbd508350af6334be29d8c8b2635040f78e68fba5b51f4d92ca754cac93c6',
    revision: 'lh:2015122300021134',
    values,
  };
  assert.deepEqual(compareSavedHousing(original, corrected), []);
});
