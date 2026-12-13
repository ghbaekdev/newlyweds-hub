import assert from 'node:assert/strict';
import test from 'node:test';

import {
  emptyMapFilters,
  mapSearchParams,
  resolveSelection,
  toMapSearch,
} from './mapSearchParams.ts';

const place = { name: 'a', address: 'a', position: { lat: 37, lng: 127 }, units: [] };
const notices = [{ key: 'rent-1', places: [place] }];

test('round trip keeps every filter and the selection', () => {
  const state = {
    filters: {
      regions: ['서울특별시|서초구'],
      kinds: ['임대'],
      statuses: ['접수 중'],
      areaMin: 20,
      areaMax: 60,
      depositMax: 100000000,
      rentMax: 500000,
      conditions: true,
    },
    selection: { notice: 'rent-1', place: 1 },
  };
  assert.deepEqual(mapSearchParams(toMapSearch(state.filters, state.selection)), state);
});

test('defaults write no params and garbage is ignored', () => {
  assert.equal(toMapSearch(emptyMapFilters, { notice: null, place: 0 }).toString(), '');
  assert.deepEqual(mapSearchParams(new URLSearchParams('area=abc&place=-3&kind=x&region=a;b')), {
    filters: emptyMapFilters,
    selection: { notice: null, place: 0 },
  });
});

test('one-sided area survives a round trip', () => {
  const filters = { ...emptyMapFilters, areaMin: 30 };
  const search = toMapSearch(filters, { notice: null, place: 0 });
  assert.equal(search.get('area'), '30-');
  assert.equal(mapSearchParams(search).filters.areaMin, 30);
});

test('selection falls back for unknown notice and place', () => {
  assert.equal(resolveSelection(notices, { notice: 'nope', place: 0 }), null);
  assert.equal(resolveSelection(notices, { notice: 'rent-1', place: 9 }).place, 0);
  assert.equal(resolveSelection(notices, { notice: 'rent-1', place: 0 }).notice, notices[0]);
});
