import assert from 'node:assert/strict';
import test from 'node:test';

import { filterMapNotices } from './filterMapNotices.ts';
import { emptyMapFilters } from './mapSearchParams.ts';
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

test('a closed notice opened by its key keeps its pins while the default filters hide it', () => {
  const closed = { ...notice, kind: '임대', status: '접수 종료', regions: [] };
  const matching = filterMapNotices([closed], emptyMapFilters, null);
  assert.deepEqual(matching, []);
  assert.deepEqual(selectedPinPlaces(closed, matching), [0, 2, 3]);
});
