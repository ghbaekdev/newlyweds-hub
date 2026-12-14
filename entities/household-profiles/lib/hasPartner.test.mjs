import assert from 'node:assert/strict';
import test from 'node:test';

import { hasPartner } from './hasPartner.ts';

test('married and prospective couples have a partner', () => {
  assert.equal(hasPartner('married'), true);
  assert.equal(hasPartner('prospective'), true);
  assert.equal(hasPartner('other'), false);
  assert.equal(hasPartner(null), false);
  assert.equal(hasPartner(undefined), false);
});
