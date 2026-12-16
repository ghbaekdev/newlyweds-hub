import assert from 'node:assert/strict';
import test from 'node:test';

import { mapNoticePath } from './mapNoticePath.ts';

test('path carries only the notice, and the place unless it is the first', () => {
  assert.equal(mapNoticePath('rent-1'), '/map?notice=rent-1');
  assert.equal(mapNoticePath('rent-1', 0), '/map?notice=rent-1');
  assert.equal(mapNoticePath('rent-1', 2), '/map?notice=rent-1&place=2');
});
