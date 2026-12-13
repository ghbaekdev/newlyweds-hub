import assert from 'node:assert/strict';
import test from 'node:test';

import { highlightDateLabel } from './highlightDateLabel.ts';

test('says today for a notice closing today, and counts down otherwise', () => {
  assert.equal(highlightDateLabel('closing', 0, '2026-12-13'), '오늘 마감');
  assert.equal(highlightDateLabel('closing', 3, '2026-12-16'), 'D-3');
});

test('says tomorrow for a notice opening tomorrow, and counts down otherwise', () => {
  assert.equal(highlightDateLabel('opening', 0, '2026-12-13'), '오늘 시작');
  assert.equal(highlightDateLabel('opening', 1, '2026-12-14'), '내일 시작');
  assert.equal(highlightDateLabel('opening', 4, '2026-12-17'), 'D-4');
});

test('shows the announcement date for a new notice', () => {
  assert.equal(highlightDateLabel('new', -2, '2026-12-11'), '12.11 공고');
  assert.equal(highlightDateLabel('new', 0, '2027-01-05'), '01.05 공고');
});
