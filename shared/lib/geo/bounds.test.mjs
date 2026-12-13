import assert from 'node:assert/strict';
import test from 'node:test';

import { inBounds } from './bounds.ts';

const bounds = { south: 37, west: 126, north: 38, east: 127 };

test('inBounds includes edges and excludes outside points', () => {
  assert.equal(inBounds({ lat: 37.5, lng: 126.5 }, bounds), true);
  assert.equal(inBounds({ lat: 37, lng: 127 }, bounds), true);
  assert.equal(inBounds({ lat: 36.9, lng: 126.5 }, bounds), false);
  assert.equal(inBounds({ lat: 37.5, lng: 127.1 }, bounds), false);
});
