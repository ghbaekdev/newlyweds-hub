import assert from 'node:assert/strict';
import test from 'node:test';

import { parsePushSubscription } from './parsePushSubscription.ts';

const keys = { p256dh: `B${'a'.repeat(86)}`, auth: 'b'.repeat(22) };
const parse = (endpoint, extra = {}) =>
  parsePushSubscription({ endpoint, expirationTime: null, keys, ...extra });

test('accepts the push services browsers use', () => {
  for (const endpoint of [
    'https://fcm.googleapis.com/fcm/send/abc:def',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/QABC',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ]) {
    assert.deepEqual(parse(endpoint), { endpoint, ...keys });
  }
});

test('rejects addresses that are not a push service', () => {
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/abc',
    'https://example.com/fcm/send/abc',
    'https://fcm.googleapis.com.evil.com/abc',
    'https://evilfcm.googleapis.com/abc',
    'https://user:pass@fcm.googleapis.com/abc',
    'https://fcm.googleapis.com:8443/abc',
    `https://fcm.googleapis.com/${'a'.repeat(2048)}`,
    'not a url',
  ]) {
    assert.equal(parse(endpoint), null, endpoint);
  }
});

test('rejects missing or malformed keys', () => {
  const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
  assert.equal(parse(endpoint, { keys: undefined }), null);
  assert.equal(parse(endpoint, { keys: { p256dh: keys.p256dh } }), null);
  assert.equal(parse(endpoint, { keys: { ...keys, auth: 'b b' } }), null);
  assert.equal(parse(endpoint, { keys: { ...keys, p256dh: 'a'.repeat(300) } }), null);
  assert.equal(parsePushSubscription(null), null);
});
