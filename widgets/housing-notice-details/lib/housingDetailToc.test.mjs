import assert from 'node:assert/strict';
import test from 'node:test';

import { housingDetailToc } from './housingDetailToc.ts';

const sections = [
  { id: 'overview', title: '단지 개요' },
  { id: 'units', title: '모집대상 주택' },
];
const ids = (detail) => housingDetailToc(detail).map(({ id }) => id);

test('공고 섹션에 본문과 같은 번호와 이동 위치를 붙인다', () => {
  assert.deepEqual(housingDetailToc({ sections, unresolved: [] }).slice(3, 5), [
    { id: 'detail-overview', label: '단지 개요', number: '01' },
    { id: 'detail-units', label: '모집대상 주택', number: '02' },
  ]);
});

test('확인하지 못한 내용은 있을 때만 넣는다', () => {
  assert.ok(!ids({ sections, unresolved: [] }).includes('detail-unresolved'));
  assert.equal(ids({ sections, unresolved: ['주차 대수'] }).at(-2), 'detail-unresolved');
});
