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

test('combines a publicly selected region with a search term and supply filters', () => {
  const regional = [
    { ...notices[0], title: '신혼부부 행복주택', regions: ['경기도|의왕시'] },
    { ...notices[1], title: '신혼부부 매입임대', regions: ['경기도|군포시'] },
    { ...notices[5], title: '신혼부부 임대', regions: ['서울특별시|마포구'] },
  ];
  assert.deepEqual(
    filterHousingNotices(regional, { ...filters, query: '신혼부부', region: '경기도|의왕시' }).map(
      ({ slug }) => slug,
    ),
    ['open'],
  );
  assert.deepEqual(
    filterHousingNotices(regional, { ...filters, region: '경기도 의왕시' }).map(({ slug }) => slug),
    ['open'],
  );
});
