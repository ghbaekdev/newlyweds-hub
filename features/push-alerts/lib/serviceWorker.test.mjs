import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../../../public/sw.js', import.meta.url), 'utf8');

function load({ windows = [] } = {}) {
  const listeners = {};
  const shown = [];
  const opened = [];
  const self = {
    location: { origin: 'https://zipalim.app' },
    addEventListener: (type, listener) => (listeners[type] = listener),
    skipWaiting: async () => {},
    registration: { showNotification: async (...args) => shown.push(args) },
    clients: {
      claim: async () => {},
      matchAll: async () => windows,
      openWindow: async (url) => opened.push(url),
    },
  };
  vm.runInNewContext(source, { self, URL });
  const fire = async (type, event) => {
    let done;
    listeners[type]({ ...event, waitUntil: (promise) => (done = promise) });
    await done;
  };
  return { listeners, shown, opened, fire };
}
const payload = { title: '제목', body: '본문', url: '/housing/rent-1', tag: 'closes-2026-12-16' };
const click = (url) => {
  const event = {
    notification: { closed: false, data: { url }, close: () => (event.closed = true) },
  };
  return event;
};

test('shows the pushed notice', async () => {
  const { shown, fire } = load();
  await fire('push', { data: { json: () => payload } });
  assert.deepEqual(JSON.parse(JSON.stringify(shown)), [
    [
      '제목',
      {
        body: '본문',
        tag: 'closes-2026-12-16',
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        data: { url: '/housing/rent-1' },
      },
    ],
  ]);
});

test('reuses an open window', async () => {
  const visited = [];
  const open = { focus: async () => open, navigate: async (url) => visited.push(url) };
  const { opened, fire } = load({ windows: [open] });
  const event = click('/housing/rent-1');
  await fire('notificationclick', event);
  assert.equal(event.closed, true);
  assert.deepEqual(visited, ['https://zipalim.app/housing/rent-1']);
  assert.deepEqual(opened, []);
});

test('opens a new window when none is open or it cannot be moved', async () => {
  const stuck = {
    focus: async () => stuck,
    navigate: async () => {
      throw new TypeError('not controlled');
    },
  };
  for (const windows of [[], [stuck]]) {
    const { opened, fire } = load({ windows });
    await fire('notificationclick', click('/calendar?conditions=on'));
    assert.deepEqual(opened, ['https://zipalim.app/calendar?conditions=on']);
  }
});

test('never leaves the site', async () => {
  const { opened, fire } = load();
  await fire('notificationclick', click('https://evil.example/a'));
  await fire('notificationclick', click('//evil.example/a'));
  assert.deepEqual(opened, ['https://zipalim.app/', 'https://zipalim.app/']);
});

test('does not intercept page requests', () => {
  assert.equal(load().listeners.fetch, undefined);
});
