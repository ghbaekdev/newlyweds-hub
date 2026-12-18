import assert from 'node:assert/strict';
import test from 'node:test';

import { feedLinks } from './feedLinks.ts';

test('세 가지 주소를 만든다', () => {
  const token = 'a'.repeat(32);
  assert.deepEqual(feedLinks('https://zipalim.app', token), {
    https: `https://zipalim.app/api/calendar/${token}`,
    webcal: `webcal://zipalim.app/api/calendar/${token}`,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(`webcal://zipalim.app/api/calendar/${token}`)}`,
  });
});
