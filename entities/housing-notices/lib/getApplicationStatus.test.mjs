import assert from 'node:assert/strict';
import test from 'node:test';

import { ApplicationStatus, getApplicationStatus } from './getApplicationStatus.ts';

test('evaluates application boundaries in Korean time', () => {
  const period = {
    startsOn: '2026-12-01',
    endsOn: '2026-12-03',
    opensAt: '10:00',
    closesAt: '16:00',
  };
  assert.equal(
    getApplicationStatus(period, Date.parse('2026-12-01T00:59:59Z')),
    ApplicationStatus.UPCOMING,
  );
  assert.equal(
    getApplicationStatus(period, Date.parse('2026-12-01T01:00:00Z')),
    ApplicationStatus.OPEN,
  );
  assert.equal(
    getApplicationStatus(period, Date.parse('2026-12-03T07:00:01Z')),
    ApplicationStatus.CLOSED,
  );
  assert.equal(
    getApplicationStatus(undefined, Date.parse('2026-12-03T07:00:01Z')),
    ApplicationStatus.UNKNOWN,
  );
});
