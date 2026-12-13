import assert from 'node:assert/strict';
import test from 'node:test';

import { saleDetailToc, showsCompetition } from './saleDetailToc.ts';

const competition = { newlywed: null, newborn: null, general: [], scores: [] };
const ids = (notice, status) => saleDetailToc(notice, status).map(({ id }) => id);

test('lists the sections in the order of the page', () => {
  assert.deepEqual(ids({ competition }, '마감'), [
    'notice-overview',
    'sale-supply',
    'sale-schedule',
    'sale-region',
    'sale-competition',
    'sale-eligibility',
    'sale-details',
  ]);
  assert.deepEqual(saleDetailToc({ competition }, '마감')[1], {
    id: 'sale-supply',
    label: '신혼 물량',
    number: '01',
  });
});

test('shows competition only after the application closed', () => {
  assert.equal(showsCompetition({ competition }, '마감'), true);
  assert.equal(showsCompetition({ competition }, '접수 중'), false);
  assert.equal(showsCompetition({ competition: null }, '마감'), false);
  assert.ok(!ids({ competition }, '접수 중').includes('sale-competition'));
  assert.equal(saleDetailToc({ competition: null }, '마감').at(-1).number, '05');
});
