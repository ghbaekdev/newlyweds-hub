import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMemoryCacheHandler } from './memory.mjs';

const stream = (text) => new Response(text).body;
const entry = (text, tags = ['notices'], timestamp = 0) =>
  Promise.resolve({
    value: stream(text),
    tags,
    timestamp,
    stale: 300,
    revalidate: 86400,
    expire: 604800,
  });
const read = async (cached) => cached && new Response(cached.value).text();

test('같은 값을 여러 번 읽을 수 있다', async () => {
  const cache = createMemoryCacheHandler({ now: () => 0 });
  await cache.set('a', entry('값'));
  assert.equal(await read(await cache.get('a', [])), '값');
  assert.equal(await read(await cache.get('a', [])), '값');
  assert.equal(await cache.get('b', []), undefined);
});

test('보관 시간이 지나면 버린다', async () => {
  let now = 0;
  const cache = createMemoryCacheHandler({ maxAge: 1000, now: () => now });
  await cache.set('a', entry('값'));
  now = 999;
  assert.equal(await read(await cache.get('a', [])), '값');
  now = 1000;
  assert.equal(await cache.get('a', []), undefined);
});

test('cacheLife가 보관 시간보다 짧으면 그때 버린다', async () => {
  let now = 0;
  const cache = createMemoryCacheHandler({ maxAge: 600_000, now: () => now });
  await cache.set(
    'a',
    entry('값').then((value) => ({ ...value, revalidate: 60 })),
  );
  now = 60_000;
  assert.equal(await cache.get('a', []), undefined);
});

test('태그를 비우면 그 전에 만든 값만 버린다', async () => {
  let now = 10;
  const cache = createMemoryCacheHandler({ now: () => now });
  await cache.set('a', entry('이전', ['notices'], 5));
  await cache.set('b', entry('다른 태그', ['benefits'], 5));
  await cache.updateTags(['notices'], { expire: 100 });
  assert.equal(await cache.get('a', []), undefined);
  assert.equal(await read(await cache.get('b', [])), '다른 태그');
  assert.equal(await cache.get('b', ['notices']), undefined);
  assert.equal(await cache.getExpiration(['notices', 'benefits']), 10);
  assert.equal(await cache.getExpiration(['benefits']), 0);

  now = 20;
  await cache.set('a', entry('이후', ['notices'], 15));
  assert.equal(await read(await cache.get('a', [])), '이후');
});

test('만드는 중인 값은 기다렸다가 함께 쓴다', async () => {
  const cache = createMemoryCacheHandler({ now: () => 0 });
  const { promise, resolve } = Promise.withResolvers();
  const saving = cache.set('a', promise);
  const reading = cache.get('a', []);
  resolve(await entry('값'));
  await saving;
  assert.equal(await read(await reading), '값');
});

test('만들지 못한 값은 저장하지 않고 다음 읽기를 막지 않는다', async () => {
  const cache = createMemoryCacheHandler({ now: () => 0 });
  await cache.set('a', Promise.reject(new Error('조회 실패')));
  assert.equal(await cache.get('a', []), undefined);
});

test('용량을 넘으면 오래 안 쓴 값부터 버린다', async () => {
  const cache = createMemoryCacheHandler({ maxBytes: 10, now: () => 0 });
  await cache.set('a', entry('aaaa'));
  await cache.set('b', entry('bbbb'));
  await cache.get('a', []);
  await cache.set('c', entry('cccc'));
  assert.equal(await cache.get('b', []), undefined);
  assert.equal(await read(await cache.get('a', [])), 'aaaa');
  assert.equal(await read(await cache.get('c', [])), 'cccc');
  await cache.set('big', entry('x'.repeat(11)));
  assert.equal(await cache.get('big', []), undefined);
  assert.equal(await read(await cache.get('a', [])), 'aaaa');
});
