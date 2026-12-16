import assert from 'node:assert/strict';
import test from 'node:test';

import { sendWindow } from './sendWindow.ts';

const at = (time) => sendWindow(Date.parse(`2026-12-16T${time}+09:00`));

test('opens from 08:00 until 21:00 in Korea', () => {
  assert.equal(at('07:59:59').open, false);
  assert.equal(at('08:00:00').open, true);
  assert.equal(at('20:59:00').open, true);
  assert.equal(at('21:00:00').open, false);
  assert.equal(at('00:30:00').open, false);
});

test('lets an undelivered push expire at 21:00 so it never arrives at night', () => {
  assert.equal(at('17:00:00').ttl, 14400);
  assert.equal(at('20:59:00').ttl, 60);
});
