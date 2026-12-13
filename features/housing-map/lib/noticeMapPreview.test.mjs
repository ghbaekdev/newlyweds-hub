import assert from 'node:assert/strict';
import test from 'node:test';

import {
  hasHousingLocations,
  housingNoticeMapPreview,
  saleNoticeMapPreview,
} from './noticeMapPreview.ts';

const now = Date.parse('2026-12-13T12:00:00+09:00');
const address = '경기도 안산시 단원구 신길동 1';
const found = {
  address,
  status: 'found',
  precision: 'exact',
  lat: 37.3,
  lng: 126.8,
  stationName: null,
  stationDistanceM: null,
  attempts: 1,
  updatedAt: '',
};
const sale = {
  id: '1',
  title: '안산신길2 B-1블록',
  kind: '공공분양',
  region: '경기도|안산시',
  location: '경기 안산시 신길동',
  address,
  totalUnits: 500,
  announceDate: '2026-11-20',
  application: { startsOn: '2026-12-10', endsOn: '2026-12-15' },
  special: null,
  firstRank: [],
  secondRank: [],
  winnersOn: null,
  contract: null,
  moveInMonth: null,
  houseTypes: [],
  competition: null,
  developer: 'LH',
  builder: null,
  phone: null,
  regulations: [],
  url: '',
  catalogSlugs: [],
};
const sources = (fields = {}) => ({
  catalog: [],
  snapshot: { fetchedAt: '', notices: [sale] },
  geocoded: [found],
  now,
  ...fields,
});

test('a sale on the map links to the map with that notice selected', () => {
  const { places, href } = saleNoticeMapPreview(sale, sources());
  assert.equal(places.length, 1);
  assert.equal(href, '/map?notice=applyhome-1');
});

test('a sale without a position shows no preview and no link', () => {
  assert.deepEqual(saleNoticeMapPreview(sale, sources({ geocoded: [] })), {
    places: null,
    href: undefined,
  });
});

test('a sale the map does not show keeps the preview but drops the link', () => {
  const { places, href } = saleNoticeMapPreview(sale, sources({ snapshot: null }));
  assert.equal(places.length, 1);
  assert.equal(href, undefined);
});

test('a housing detail needs at least one location', () => {
  const row = (locations) => ({ document_version: 'v', organized_at: '', result: { locations } });
  assert.equal(hasHousingLocations(null), false);
  assert.equal(hasHousingLocations(row([])), false);
  assert.equal(hasHousingLocations(row([{ name: 'a', address }])), true);
});

test('a housing detail keeps its preview without a link when the catalog failed', () => {
  const row = {
    document_version: 'v',
    organized_at: '',
    result: { facts: {}, locations: [{ name: '신길', address, units: [] }] },
  };
  const { places, href } = housingNoticeMapPreview('lh-1', row, sources({ catalog: null }));
  assert.equal(places.length, 1);
  assert.equal(href, undefined);
});
