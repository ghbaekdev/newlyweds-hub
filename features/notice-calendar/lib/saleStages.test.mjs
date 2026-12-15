import assert from 'node:assert/strict';
import test from 'node:test';

import { saleStages } from './saleStages.ts';

const day = (on) => ({ startsOn: on, endsOn: on });
const base = {
  special: day('2026-12-14'),
  firstRank: [
    { area: '해당지역', ...day('2026-12-15') },
    { area: '기타지역', ...day('2026-12-15') },
  ],
  secondRank: [{ area: '해당지역', ...day('2026-12-16') }],
  winnersOn: '2026-12-23',
  contract: { startsOn: '2027-01-04', endsOn: '2027-01-06' },
};

test('하루짜리 단계는 한 일정, 이틀 이상은 시작과 마감', () => {
  assert.deepEqual(saleStages(base), [
    { label: '특별공급', on: '2026-12-14' },
    { label: '1순위', on: '2026-12-15' },
    { label: '2순위', on: '2026-12-16' },
    { label: '당첨자 발표', on: '2026-12-23' },
    { label: '계약 시작', on: '2027-01-04' },
    { label: '계약 마감', on: '2027-01-06' },
  ]);
});

test('거주 지역마다 기간이 다르면 지역을 붙여 따로 올린다', () => {
  const stages = saleStages({
    ...base,
    firstRank: [
      { area: '해당지역', ...day('2026-12-15') },
      { area: '기타경기', ...day('2026-12-16') },
      { area: '기타지역', ...day('2026-12-16') },
    ],
  });
  assert.deepEqual(
    stages.filter(({ label }) => label.startsWith('1순위')),
    [
      { label: '1순위(해당지역)', on: '2026-12-15' },
      { label: '1순위(기타경기·기타지역)', on: '2026-12-16' },
    ],
  );
});

test('이틀 이상 순위에 지역이 갈리면 지역 뒤에 시작과 마감을 붙인다', () => {
  const stages = saleStages({
    ...base,
    firstRank: [
      { area: '해당지역', startsOn: '2026-12-15', endsOn: '2026-12-16' },
      { area: '기타경기', startsOn: '2026-12-17', endsOn: '2026-12-18' },
      { area: '기타지역', startsOn: '2026-12-17', endsOn: '2026-12-18' },
    ],
  });
  assert.deepEqual(
    stages.filter(({ label }) => label.startsWith('1순위')),
    [
      { label: '1순위(해당지역) 시작', on: '2026-12-15' },
      { label: '1순위(해당지역) 마감', on: '2026-12-16' },
      { label: '1순위(기타경기·기타지역) 시작', on: '2026-12-17' },
      { label: '1순위(기타경기·기타지역) 마감', on: '2026-12-18' },
    ],
  );
});

test('지역이 하나여도 이틀 이상이면 시작과 마감', () => {
  const stages = saleStages({
    ...base,
    special: { startsOn: '2026-12-14', endsOn: '2026-12-15' },
  });
  assert.deepEqual(stages.slice(0, 2), [
    { label: '특별공급 시작', on: '2026-12-14' },
    { label: '특별공급 마감', on: '2026-12-15' },
  ]);
});

test('같은 날은 특별공급, 1순위, 2순위, 당첨자 발표, 계약 순', () => {
  const same = day('2026-12-15');
  const stages = saleStages({
    special: same,
    firstRank: [{ area: '해당지역', ...same }],
    secondRank: [{ area: '해당지역', ...same }],
    winnersOn: '2026-12-15',
    contract: same,
  });
  assert.deepEqual(
    stages.map(({ label }) => label),
    ['특별공급', '1순위', '2순위', '당첨자 발표', '계약'],
  );
});

test('없는 단계는 건너뛴다', () => {
  assert.deepEqual(
    saleStages({ special: null, firstRank: [], secondRank: [], winnersOn: null, contract: null }),
    [],
  );
});
