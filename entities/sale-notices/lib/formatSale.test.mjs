import assert from 'node:assert/strict';
import test from 'node:test';

import { formatManwon, newlywedSupply } from './formatSale.ts';

test('shortens prices given in 만원', () => {
  assert.equal(formatManwon(52700), '5.27억');
  assert.equal(formatManwon(100000), '10억');
  assert.equal(formatManwon(9800), '9,800만');
});

test('summarizes the units for newlyweds', () => {
  const supply = (newlywedUnits, newbornUnits, kind = '민영') =>
    newlywedSupply({ kind, houseTypes: [{ newlywedUnits, newbornUnits }] });
  assert.equal(supply(45, 30), '신혼부부 특공 45세대 · 신생아 특공 30세대');
  assert.equal(supply(45, 0), '신혼부부 특공 45세대');
  assert.equal(supply(0, 30), '신생아 특공 30세대');
  assert.equal(supply(0, 0), '신혼 특공 없음');
  assert.equal(supply(0, 0, '신혼희망타운'), '전 세대 신혼부부 대상');
});
