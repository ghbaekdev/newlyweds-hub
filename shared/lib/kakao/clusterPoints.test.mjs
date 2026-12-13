import assert from 'node:assert/strict';
import test from 'node:test';

import { clusterPoints } from './clusterPoints.ts';

const point = (id, lat, lng) => ({ id, position: { lat, lng } });

test('한 칸에 하나뿐인 점은 그대로 남는다', () => {
  const items = clusterPoints([point('a', 37.5, 127.0), point('b', 37.6, 127.1)], 10);

  assert.deepEqual(
    items.map((item) => item.kind),
    ['point', 'point'],
  );
  assert.equal(items[0].kind === 'point' && items[0].point.id, 'a');
});

test('가까운 점은 숫자 원 하나로 합쳐지고 범위와 가운데를 가진다', () => {
  // 1픽셀 = 100m면 한 칸(80px)은 8km. 두 점은 수백 m 떨어져 있다.
  const items = clusterPoints(
    [point('a', 37.501, 127.001), point('b', 37.503, 127.004), point('c', 35.1, 129.0)],
    100,
  );

  assert.equal(items.length, 2);
  const cluster = items.find((item) => item.kind === 'cluster');
  assert.ok(cluster);
  assert.equal(cluster.count, 2);
  assert.deepEqual(cluster.ids, ['a', 'b']);
  assert.deepEqual(cluster.bounds, { south: 37.501, west: 127.001, north: 37.503, east: 127.004 });
  assert.ok(Math.abs(cluster.position.lat - 37.502) < 1e-9);
  assert.ok(Math.abs(cluster.position.lng - 127.0025) < 1e-9);
});

test('확대하면 같은 점들이 다시 흩어진다', () => {
  const points = [point('a', 37.501, 127.001), point('b', 37.503, 127.004)];

  assert.equal(clusterPoints(points, 100).length, 1);
  assert.equal(clusterPoints(points, 1).length, 2);
});

test('묶음의 key는 지도를 옮겨도 같은 칸이면 그대로다', () => {
  const first = clusterPoints([point('a', 37.501, 127.001), point('b', 37.502, 127.002)], 100);
  const second = clusterPoints(
    [point('b', 37.502, 127.002), point('a', 37.501, 127.001), point('c', 35.1, 129.0)],
    100,
  );

  const key = (items) => items.find((item) => item.kind === 'cluster')?.key;
  assert.equal(key(first), key(second));
});

test('처음 나온 순서를 지킨다', () => {
  const items = clusterPoints(
    [point('c', 35.1, 129.0), point('a', 37.501, 127.001), point('b', 37.502, 127.002)],
    100,
  );

  assert.deepEqual(
    items.map((item) => item.kind),
    ['point', 'cluster'],
  );
});

test('점이 없으면 빈 목록', () => {
  assert.deepEqual(clusterPoints([], 100), []);
});
