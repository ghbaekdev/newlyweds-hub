import assert from 'node:assert/strict';
import test from 'node:test';

import { deliverAlerts } from './deliverAlerts.ts';

const today = '2026-12-16';
const devices = [
  { endpoint: 'phone', p256dh: 'p', auth: 'a' },
  { endpoint: 'laptop', p256dh: 'p', auth: 'a' },
];
const item = (key) => ({
  key,
  targetOn: '2026-12-18',
  notice: { key, title: `공고 ${key}`, href: `/housing/${key}` },
});
const alert = (kind, ...keys) => ({ kind, items: keys.map(item) });

/** 기기별 결과를 정하고, 부른 순서를 남긴다. */
function setup(results, claim = (items) => items) {
  const log = { sent: [], released: [], removed: [], delivered: [] };
  const ports = {
    claim: async (_, __, items) => claim(items),
    release: async (_, kind, items) => {
      log.released.push([kind, items.map(({ key }) => key)]);
    },
    send: async ({ endpoint }, message, ttl) => {
      log.sent.push({ endpoint, title: message.title, ttl });
      return results[endpoint];
    },
    removeDevice: async (endpoint) => {
      log.removed.push(endpoint);
    },
    markDelivered: async (endpoints) => {
      log.delivered.push(...endpoints);
    },
  };
  return { log, run: (...alerts) => deliverAlerts('user', devices, alerts, today, 600, ports) };
}

test('counts an alert as sent when one device received it', async () => {
  const { log, run } = setup({ phone: 'delivered', laptop: 'failed' });
  assert.deepEqual(await run(alert('closes', 'a')), {
    sent: 1,
    skipped: 0,
    failed: 0,
    removedDevices: 0,
  });
  assert.deepEqual(log.released, []);
  assert.deepEqual(log.delivered, ['phone']);
  assert.equal(log.sent[0].ttl, 600);
});

test('gives the claim back when no device received it', async () => {
  const { log, run } = setup({ phone: 'failed', laptop: 'failed' });
  const result = await run(alert('closes', 'a', 'b'));
  assert.equal(result.failed, 1);
  assert.equal(result.sent, 0);
  assert.deepEqual(log.released, [['closes', ['a', 'b']]]);
});

test('removes expired devices and stops using them', async () => {
  const { log, run } = setup({ phone: 'gone', laptop: 'delivered' });
  const result = await run(alert('opens', 'a'), alert('closes', 'a'));
  assert.equal(result.sent, 2);
  assert.equal(result.removedDevices, 1);
  assert.deepEqual(log.removed, ['phone']);
  assert.deepEqual(
    log.sent.map(({ endpoint }) => endpoint),
    ['phone', 'laptop', 'laptop'],
  );
});

test('gives the claim back when every device expired', async () => {
  const { log, run } = setup({ phone: 'gone', laptop: 'gone' });
  const result = await run(alert('opens', 'a'), alert('closes', 'b'));
  assert.equal(result.sent, 0);
  assert.deepEqual(log.removed, ['phone', 'laptop']);
  assert.deepEqual(log.released, [['opens', ['a']]]);
  assert.equal(log.sent.length, 2);
});

test('sends nothing when another run already claimed the alert', async () => {
  const { log, run } = setup({ phone: 'delivered', laptop: 'delivered' }, () => []);
  assert.equal((await run(alert('closes', 'a'))).skipped, 1);
  assert.deepEqual(log.sent, []);
});

test('words the alert with the notices it claimed', async () => {
  const { log, run } = setup({ phone: 'delivered', laptop: 'delivered' }, (items) =>
    items.slice(1),
  );
  await run(alert('closes', 'a', 'b', 'c'));
  assert.match(log.sent[0].title, /공고 b 외 1건$/);
});
