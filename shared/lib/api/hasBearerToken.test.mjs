import assert from 'node:assert/strict';
import test from 'node:test';

import { hasBearerToken } from './hasBearerToken.ts';

const request = (authorization) =>
  new Request('https://example.org', { headers: authorization ? { authorization } : {} });

test('accepts only the configured bearer token', () => {
  assert.equal(hasBearerToken(request('Bearer secret'), 'secret'), true);
  assert.equal(hasBearerToken(request('bearer secret'), 'secret'), true);
  for (const value of ['Bearer secre', 'Bearer secret2', 'Bearer ', 'secret', 'Basic secret', ''])
    assert.equal(hasBearerToken(request(value), 'secret'), false, value);
});

test('an unconfigured secret accepts nobody', () => {
  for (const secret of [undefined, ''])
    for (const value of ['Bearer ', 'Bearer undefined', ''])
      assert.equal(hasBearerToken(request(value), secret), false);
});
