import assert from 'node:assert/strict';
import test from 'node:test';

import { isFeedToken, newFeedToken } from './feedToken.ts';

test('만든 값은 32자이고 검사를 통과한다', () => {
  const token = newFeedToken();
  assert.equal(token.length, 32);
  assert.equal(isFeedToken(token), true);
  assert.notEqual(token, newFeedToken());
});

test('모양이 다르면 거절한다', () => {
  for (const value of [
    '',
    'a'.repeat(31),
    'a'.repeat(33),
    'a'.repeat(4000),
    '../'.repeat(11),
    '가'.repeat(32),
    `${'a'.repeat(31)}.`,
    undefined,
    null,
    1,
  ])
    assert.equal(isFeedToken(value), false);
});
