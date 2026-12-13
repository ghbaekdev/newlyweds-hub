import assert from 'node:assert/strict';
import test from 'node:test';

import { toHousingNoticeSummary } from './toHousingNoticeSummary.ts';

const now = Date.parse('2026-12-12T12:00:00+09:00');
const notice = {
  slug: 'gh-apply-01-864',
  title: '장기전세주택 입주자 모집',
  kind: '임대',
  supplier: 'GH',
  supplyType: '장기전세',
  regions: [
    '경기도 화성시 동탄구',
    '경기도 화성시 병점구',
    '서울특별시 고덕강일지구',
    '인천광역시',
  ],
  announceDate: '2026-12-04',
  startsOn: '2026-12-10',
  endsOn: '2026-12-11',
  pdfStatus: 'parsed',
};
const facts = {
  tenure: '월세',
  regions: [
    { sido: '경기도', sigungu: '남양주시' },
    { sido: '경기도', sigungu: null },
  ],
  targetGroups: ['신혼부부'],
  application: { opensAt: '2026-12-14T10:00', closesAt: '2026-12-17T16:00', methods: [] },
};

test('uses the organized values before the catalog', () => {
  const summary = toHousingNoticeSummary(notice, facts, now);
  assert.equal(summary.organized, true);
  assert.equal(summary.tenure, '월세');
  assert.deepEqual(summary.regions, ['경기도|남양주시', '경기도']);
  assert.deepEqual(summary.targetGroups, ['신혼부부']);
  assert.equal(summary.applicationStatus, '접수 예정');
  assert.equal(summary.closesAt, Date.parse('2026-12-17T16:00:00+09:00'));
});

test('falls back to the catalog without details', () => {
  const summary = toHousingNoticeSummary(notice, undefined, now);
  assert.equal(summary.organized, false);
  assert.equal(summary.applicationStatus, '접수 종료');
  assert.deepEqual(summary.regions, ['경기도|화성시', '서울특별시', '인천광역시']);
  assert.deepEqual(summary.targetGroups, []);
});

test('knows the tenure only when the catalog says so', () => {
  const tenure = (fields) =>
    toHousingNoticeSummary({ ...notice, ...fields }, undefined, now).tenure;
  assert.equal(tenure({}), '전세');
  assert.equal(tenure({ kind: '분양', supplyType: '' }), '분양');
  assert.equal(tenure({ supplyType: '매입임대' }), null);
});

test('marks a notice announced within the last seven days as new', () => {
  const isNew = (announceDate) =>
    toHousingNoticeSummary({ ...notice, announceDate }, undefined, now).isNew;
  assert.equal(isNew('2026-12-06'), true);
  assert.equal(isNew('2026-12-04'), false);
  assert.equal(isNew(null), false);
});
