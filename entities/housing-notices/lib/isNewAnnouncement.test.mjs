import assert from 'node:assert/strict';
import test from 'node:test';

import { isNewAnnouncement } from './isNewAnnouncement.ts';

test('marks announcements from the last seven days, today included', () => {
  assert.equal(isNewAnnouncement('2026-12-13', '2026-12-13'), true);
  assert.equal(isNewAnnouncement('2026-12-07', '2026-12-13'), true);
  assert.equal(isNewAnnouncement('2026-12-06', '2026-12-13'), false);
});

test('counts days across a year end', () => {
  assert.equal(isNewAnnouncement('2026-12-27', '2027-01-02'), true);
  assert.equal(isNewAnnouncement('2026-12-26', '2027-01-02'), false);
});

test('leaves out announcements without a date or dated in the future', () => {
  assert.equal(isNewAnnouncement(null, '2026-12-13'), false);
  assert.equal(isNewAnnouncement('2026-12-14', '2026-12-13'), false);
});
