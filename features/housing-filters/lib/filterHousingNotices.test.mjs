import assert from 'node:assert/strict';
import test from 'node:test';

import * as housingFilters from './personalizeNotices.ts';

const notices = [
  {
    slug: 'met',
    kind: '임대',
    supplier: 'LH',
    applicationStatus: '접수 중',
    eligibilityStatus: 'met',
  },
  { slug: 'unknown', kind: '임대', supplier: 'LH', eligibilityStatus: 'unreviewed' },
  { slug: 'unmet', kind: '임대', supplier: 'LH', eligibilityStatus: 'unmet' },
  { slug: 'closed', kind: '임대', supplier: 'LH', applicationStatus: '접수 종료' },
  { slug: 'cancelled', kind: '임대', supplier: 'LH', cancelled: true },
  { slug: 'sale', kind: '분양', supplier: 'LH', eligibilityStatus: 'met' },
  { slug: 'sh', kind: '임대', supplier: 'SH', eligibilityStatus: 'met' },
];

const filters = {
  query: '',
  kind: '임대',
  supplier: 'LH',
  supplyType: '',
  applicationStatus: '',
  eligibility: 'possible',
};

test('keeps unreviewed notices in the saved conditions search while combining supply filters', () => {
  assert.deepEqual(
    housingFilters.filterHousingNotices(notices, filters).map(({ slug }) => slug),
    ['met', 'unknown', 'closed'],
  );
});

test('shows only verified matches when combined with the current application period', () => {
  assert.deepEqual(
    housingFilters
      .filterHousingNotices(notices, {
        ...filters,
        eligibility: 'met',
        applicationStatus: '접수 중',
      })
      .map(({ slug }) => slug),
    ['met'],
  );
});
