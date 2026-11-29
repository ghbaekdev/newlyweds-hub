import assert from 'node:assert/strict';
import test from 'node:test';

import { filterHousingNotices } from './personalizeNotices.ts';

const notices = [
  {
    slug: 'open',
    kind: '임대',
    supplier: 'LH',
    applicationStatus: '접수 중',
  },
  { slug: 'unknown', kind: '임대', supplier: 'LH' },
  { slug: 'closed', kind: '임대', supplier: 'LH', applicationStatus: '접수 종료' },
  { slug: 'cancelled', kind: '임대', supplier: 'LH', cancelled: true },
  { slug: 'sale', kind: '분양', supplier: 'LH' },
  { slug: 'sh', kind: '임대', supplier: 'SH' },
];

const filters = {
  query: '',
  kind: '임대',
  supplier: 'LH',
  supplyType: '',
  applicationStatus: '',
};

test('combines supply filters across application statuses', () => {
  assert.deepEqual(
    filterHousingNotices(notices, filters).map(({ slug }) => slug),
    ['open', 'unknown', 'closed', 'cancelled'],
  );
});

test('excludes cancelled and closed notices when filtering for open applications', () => {
  assert.deepEqual(
    filterHousingNotices(notices, {
      ...filters,
      applicationStatus: '접수 중',
    }).map(({ slug }) => slug),
    ['open'],
  );
});
