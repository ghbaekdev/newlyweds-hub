import assert from 'node:assert/strict';
import test from 'node:test';

import { registeredResidency } from './benefitResidency.ts';

test('a saved first-of-month residence cannot resolve a mid-month anniversary', () => {
  const context = {
    mode: 'current',
    profile: {
      applicant_residence_province: '경기도',
      applicant_residence_district: '하남시',
      applicant_residence_since: '2026-05-01',
    },
  };
  assert.equal(
    registeredResidency(context, '경기도|하남시', 'applicant', '2026-11-28', 6),
    undefined,
  );
  assert.equal(registeredResidency(context, '경기도|하남시', 'applicant', '2026-12-01', 6), true);
  assert.equal(registeredResidency(context, '경기도|하남시', 'both', '2026-12-01', 6), undefined);
});
