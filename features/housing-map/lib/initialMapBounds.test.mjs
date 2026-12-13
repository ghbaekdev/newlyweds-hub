import assert from 'node:assert/strict';
import test from 'node:test';

import { initialMapBounds, SEOUL_BOUNDS } from './initialMapBounds.ts';

const notice = (key, regions, positions) => ({
  key,
  regions,
  places: positions.map((position) => ({ position })),
});

const notices = [
  notice('a', ['서울특별시|서초구'], [{ lat: 37.48, lng: 126.98 }, null]),
  notice('b', ['경기도|성남시'], [{ lat: 37.4, lng: 127.1 }]),
  notice('c', ['경기도|수원시'], [{ lat: 37.26, lng: 127.02 }]),
];

test('initialMapBounds starts at the selected notice', () => {
  assert.deepEqual(initialMapBounds(notices, { notice: 'b', place: 0 }, ['서울특별시']), {
    south: 37.4,
    west: 127.1,
    north: 37.4,
    east: 127.1,
  });
});

test('initialMapBounds falls back to notices in the desired regions', () => {
  assert.deepEqual(initialMapBounds(notices, { notice: 'nope', place: 0 }, ['경기도']), {
    south: 37.26,
    west: 127.02,
    north: 37.4,
    east: 127.1,
  });
});

test('initialMapBounds falls back to Seoul', () => {
  assert.deepEqual(initialMapBounds(notices, { notice: null, place: 0 }, []), SEOUL_BOUNDS);
  assert.deepEqual(
    initialMapBounds(notices, { notice: null, place: 0 }, ['부산광역시']),
    SEOUL_BOUNDS,
  );
});
