import assert from 'node:assert/strict';
import test from 'node:test';

import { ApplicationStatus } from '../../../entities/housing-notices/lib/getApplicationStatus.ts';
import { MatchStatus } from '../../../entities/housing-notices/lib/matchHousingRoutes.ts';
import { HousingSort, sortHousingMatches } from './sortHousingMatches.ts';

test('condition order groups matches before ordering open deadlines', () => {
  const notice = (slug, status, applicationStatus, deadline) => ({
    slug,
    match: { status },
    applicationStatus,
    deadline,
  });
  const rows = [
    notice('closed', MatchStatus.CLOSED, ApplicationStatus.CLOSED, 1),
    notice('unknown', MatchStatus.UNKNOWN, ApplicationStatus.OPEN, 2),
    notice('upcoming', MatchStatus.ELIGIBLE, ApplicationStatus.UPCOMING, 3),
    notice('later', MatchStatus.ELIGIBLE, ApplicationStatus.OPEN, 5),
    notice('earlier', MatchStatus.ELIGIBLE, ApplicationStatus.OPEN, 4),
  ];
  assert.deepEqual(
    sortHousingMatches(rows, HousingSort.CONDITIONS).map((row) => row.slug),
    ['earlier', 'later', 'upcoming', 'unknown', 'closed'],
  );
  assert.deepEqual(
    sortHousingMatches(rows, HousingSort.DEADLINE).map((row) => row.slug),
    ['unknown', 'upcoming', 'earlier', 'later', 'closed'],
  );
});
