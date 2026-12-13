import assert from 'node:assert/strict';
import test from 'node:test';

import { selectedPinPlaces } from './selectedPinPlaces.ts';

const position = { lat: 37.5, lng: 127 };
const notice = {
  key: 'a',
  places: [{ position }, { position: null }, { position }, { position }],
};

test('selectedPinPlaces keeps only the places that match the filters', () => {
  assert.deepEqual(selectedPinPlaces(notice, [{ notice, places: [2] }]), [2]);
});

test('selectedPinPlaces falls back to every positioned place when the notice does not match', () => {
  assert.deepEqual(selectedPinPlaces(notice, [{ notice: { key: 'b' }, places: [0] }]), [0, 2, 3]);
});
