import assert from 'node:assert/strict';
import test from 'node:test';

import { formatPhone } from './formatPhone.ts';

test('adds hyphens to Korean phone numbers', () => {
  assert.equal(formatPhone('0546338898'), '054-633-8898');
  assert.equal(formatPhone('16615596'), '1661-5596');
  assert.equal(formatPhone('0212345678'), '02-1234-5678');
  assert.equal(formatPhone('021234567'), '02-123-4567');
  assert.equal(formatPhone('01012345678'), '010-1234-5678');
});

test('keeps numbers it does not recognise as they are', () => {
  assert.equal(formatPhone('054-633-8898'), '054-633-8898');
  assert.equal(formatPhone('1600-1004(내선 2)'), '1600-1004(내선 2)');
  assert.equal(formatPhone('12345'), '12345');
});
