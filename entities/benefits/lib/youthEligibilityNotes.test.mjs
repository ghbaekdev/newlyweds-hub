import assert from 'node:assert/strict';
import test from 'node:test';

import { asOf, singleYouth } from '../../household-profiles/lib/testProfiles.fixture.mjs';
import { youthEligibilityNotes } from './youthEligibilityNotes.ts';

const youthBenefit = (youth = {}, fields = {}) => ({
  relevance: null,
  youth_relevance: 'core',
  age_min: null,
  age_max: null,
  homeless_required: false,
  eligibility: {
    youth: {
      independent_required: null,
      parent_income_max_median_pct: null,
      employment: null,
      sme_required: null,
      ...youth,
    },
  },
  ...fields,
});
const withConditions = (conditions) => ({
  ...singleYouth,
  housing_conditions: { ...singleYouth.housing_conditions, ...conditions },
});

test('a home owner is told about the homeless requirement', () => {
  const owner = withConditions({ householdHomeOwnership: 'owned' });
  assert.deepEqual(
    youthEligibilityNotes(youthBenefit({}, { homeless_required: true }), owner, asOf),
    ['무주택 요건이 있는데 주택 소유로 저장했어요'],
  );
  assert.deepEqual(youthEligibilityNotes(youthBenefit(), owner, asOf), []);
});

test('an employment mismatch lists the allowed statuses', () => {
  const benefit = youthBenefit({ employment: ['employed', 'founder'] });
  assert.deepEqual(youthEligibilityNotes(benefit, singleYouth, asOf), ['대상은 재직·창업이에요']);
  assert.deepEqual(
    youthEligibilityNotes(benefit, withConditions({ employmentStatus: 'employed' }), asOf),
    [],
  );
  // 고용 상태를 저장하지 않았으면 비교하지 않는다.
  assert.deepEqual(
    youthEligibilityNotes(benefit, withConditions({ employmentStatus: undefined }), asOf),
    [],
  );
});

test('only a saved non-SME answer gets the SME note', () => {
  const benefit = youthBenefit({ sme_required: true });
  assert.deepEqual(youthEligibilityNotes(benefit, withConditions({ smeEmployee: false }), asOf), [
    '중소기업 재직자만 신청할 수 있어요',
  ]);
  assert.deepEqual(youthEligibilityNotes(benefit, singleYouth, asOf), []);
});

test('benefits not for youth get no youth notes', () => {
  const benefit = youthBenefit({ sme_required: true }, { youth_relevance: null });
  assert.deepEqual(
    youthEligibilityNotes(benefit, withConditions({ smeEmployee: false }), asOf),
    [],
  );
});
