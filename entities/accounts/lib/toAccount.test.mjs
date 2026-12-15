import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AuthProvider } from '../model/types.ts';
import { toAccount } from './toAccount.ts';

const kakao = { id: 'kakao-1', provider: 'kakao' };
const naver = { id: 'naver-1', provider: 'custom:naver' };

test('reads the provider and its user id from a single identity', () => {
  assert.deepEqual(toAccount({ id: 'user', identities: [kakao] }), {
    id: 'user',
    provider: AuthProvider.KAKAO,
    providerId: 'kakao-1',
  });
  assert.deepEqual(toAccount({ id: 'user', identities: [naver] }), {
    id: 'user',
    provider: AuthProvider.NAVER,
    providerId: 'naver-1',
  });
});

test('rejects missing, linked, and unsupported identities', () => {
  assert.equal(toAccount(null), null);
  assert.equal(toAccount({ id: 'user' }), null);
  assert.equal(toAccount({ id: 'user', identities: [] }), null);
  assert.equal(toAccount({ id: 'user', identities: [kakao, naver] }), null);
  assert.equal(toAccount({ id: 'user', identities: [{ id: 'a', provider: 'email' }] }), null);
  assert.equal(toAccount({ id: 'user', identities: [{ id: 'a', provider: 'naver' }] }), null);
});
