import assert from 'node:assert/strict';
import test from 'node:test';

import { placesBounds } from './mapBounds.ts';

test('placesBounds ignores null positions', () => {
  const places = [
    { position: { lat: 37.5, lng: 127 } },
    { position: null },
    { position: { lat: 37.2, lng: 127.4 } },
  ];
  assert.deepEqual(placesBounds(places), { south: 37.2, west: 127, north: 37.5, east: 127.4 });
  assert.equal(placesBounds([{ position: null }]), null);
  assert.equal(placesBounds([]), null);
});
