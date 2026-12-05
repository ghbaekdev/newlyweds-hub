import assert from 'node:assert/strict';
import test from 'node:test';

import { parseSearchQuery } from './parseSearchQuery.ts';

test('normalizes the first query and limits it by code point', () => {
  assert.equal(parseSearchQuery([' 서울  강서 ', '부산']), '서울 강서');
  assert.equal(parseSearchQuery(undefined), '');
  assert.equal(parseSearchQuery('   '), '');
  assert.equal(parseSearchQuery('😀'.repeat(101)), '😀'.repeat(100));
});
