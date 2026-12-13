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
