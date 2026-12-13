import assert from 'node:assert/strict';
import test from 'node:test';

import { MapSort, sortMapResults } from './sortMapResults.ts';

const entry = (key, opensOn, closesOn) => ({ notice: { key, opensOn, closesOn } });
const entries = [
  entry('late', '2026-12-01', '2026-12-30'),
  entry('unknown', null, null),
  entry('soon', '2026-11-20', '2026-12-15'),
  entry('new', '2026-12-20', '2026-12-30'),
];
const keys = (list) => list.map(({ notice }) => notice.key);

test('sortMapResults puts the nearest deadline first and unknown dates last', () => {
  assert.deepEqual(keys(sortMapResults(entries, MapSort.DEADLINE)), [
    'soon',
    'late',
    'new',
    'unknown',
  ]);
});

test('sortMapResults puts the latest start first', () => {
  assert.deepEqual(keys(sortMapResults(entries, MapSort.LATEST)), [
    'new',
    'late',
    'soon',
    'unknown',
  ]);
});

test('by deadline, closed notices come after the rest, the latest closed first', () => {
  const closed = (key, closesOn) => ({
    notice: { key, opensOn: null, closesOn, status: '접수 종료' },
  });
  const list = [
    { notice: { key: 'open-20', opensOn: null, closesOn: '2026-12-20', status: '접수 중' } },
    closed('closed-11-01', '2026-11-01'),
    closed('closed-12-01', '2026-12-01'),
    { notice: { key: 'open-15', opensOn: null, closesOn: '2026-12-15', status: '접수 중' } },
  ];
  assert.deepEqual(keys(sortMapResults(list, MapSort.DEADLINE)), [
    'open-15',
    'open-20',
    'closed-12-01',
    'closed-11-01',
  ]);
});
