import assert from 'node:assert/strict';
import test from 'node:test';

import { backoffMs, gov24Get } from './gov24.mjs';

process.env.DATA_GO_KR_SERVICE_KEY = 'test-key';

const limited = () => ({
  ok: true,
  status: 200,
  text: async () => JSON.stringify({ code: -10, msg: '트래픽 허용 횟수를 초과하였습니다.' }),
});
const success = () => ({
  ok: true,
  status: 200,
  text: async () => JSON.stringify({ data: [{ a: 1 }] }),
});

function fakeFetch(responses) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    return responses[Math.min(calls.length - 1, responses.length - 1)]();
  };
  return { impl, calls };
}

test('doubles the wait on each retry', () => {
  assert.deepEqual([0, 1, 2, 3].map(backoffMs), [1000, 2000, 4000, 8000]);
});

test('retries a rate-limit response and returns the later success', async () => {
  const { impl, calls } = fakeFetch([limited, limited, success]);
  const waits = [];
  const json = await gov24Get(
    'serviceDetail',
    {},
    { fetchImpl: impl, sleepImpl: async (ms) => waits.push(ms) },
  );
  assert.deepEqual(json.data, [{ a: 1 }]);
  assert.equal(calls.length, 3);
  assert.deepEqual(waits, [1000, 2000]);
});

test('gives up after the max attempts on a persistent rate limit', async () => {
  const { impl, calls } = fakeFetch([limited]);
  await assert.rejects(
    gov24Get(
      'supportConditions',
      {},
      { fetchImpl: impl, sleepImpl: async () => {}, maxAttempts: 6 },
    ),
    /code -10/,
  );
  assert.equal(calls.length, 6);
});

test('retries network errors but not other API errors', async () => {
  let n = 0;
  const flaky = async () => {
    if (n++ === 0) throw new Error('socket hang up');
    return success();
  };
  const json = await gov24Get('serviceList', {}, { fetchImpl: flaky, sleepImpl: async () => {} });
  assert.equal(json.data.length, 1);

  const bad = {
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ code: -4, msg: '등록되지 않은 인증키' }),
  };
  const { impl, calls } = fakeFetch([() => bad]);
  await assert.rejects(
    gov24Get('serviceList', {}, { fetchImpl: impl, sleepImpl: async () => {} }),
    /code -4/,
  );
  assert.equal(calls.length, 1);
});
