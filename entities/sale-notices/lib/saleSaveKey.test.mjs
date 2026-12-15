import assert from 'node:assert/strict';
import test from 'node:test';

import { parseSaleSaveKey, saleSaveKey, savedSaleKeys } from './saleSaveKey.ts';

test('청약홈 id와 저장 키를 오간다', () => {
  assert.equal(saleSaveKey('2026000123'), 'applyhome-2026000123');
  assert.equal(parseSaleSaveKey('applyhome-2026000123'), '2026000123');
  assert.equal(parseSaleSaveKey('sale-12'), null);
  assert.equal(parseSaleSaveKey('applyhome-'), null);
  assert.equal(parseSaleSaveKey('applyhome-12a'), null);
});

test('묶인 카탈로그 slug도 같은 분양의 저장 키다', () => {
  const links = new Map([
    ['sale-7', '100'],
    ['lh-9', '100'],
    ['sale-8', '200'],
  ]);
  assert.deepEqual(savedSaleKeys('100', links), ['applyhome-100', 'sale-7', 'lh-9']);
  assert.deepEqual(savedSaleKeys('300', links), ['applyhome-300']);
});
