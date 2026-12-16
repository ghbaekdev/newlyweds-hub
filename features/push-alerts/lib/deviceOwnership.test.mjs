import assert from 'node:assert/strict';
import test from 'node:test';

import { deviceOwnership } from './deviceOwnership.ts';

const own = (fields) => deviceOwnership({ ownerId: 'a', userId: 'a', authError: null, ...fields });

test('keeps the subscription of the person who is signed in', () => {
  assert.equal(own({}), 'keep');
});

test('drops a subscription that belongs to someone else or to nobody', () => {
  assert.equal(own({ userId: 'b' }), 'drop');
  assert.equal(own({ ownerId: null }), 'drop');
  assert.equal(own({ userId: null }), 'drop');
});

test('drops the subscription when the session ended', () => {
  const ended = { name: 'AuthSessionMissingError', status: 400 };
  assert.equal(own({ userId: null, authError: ended }), 'drop');
  assert.equal(own({ userId: null, authError: { name: 'AuthApiError', status: 403 } }), 'drop');
});

test('keeps the subscription when the auth server could not answer', () => {
  for (const authError of [
    { name: 'AuthRetryableFetchError', status: 0 },
    { name: 'AuthApiError', status: 500 },
    { name: 'AuthApiError', status: 429 },
    { name: 'AuthUnknownError' },
  ])
    assert.equal(own({ userId: null, authError }), 'keep', authError.name);
});
